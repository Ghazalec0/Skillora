import Stripe from 'stripe';
import axios from 'axios';
import crypto from 'crypto';
 import { AppError } from '../utils/index.util.js';
import { HTTP_STATUS ,environment} from '../config/index.config.js';

 
const stripe = new Stripe(environment.stripe.SECRET_KEY);

const PAYMOB_BASE_URL = 'https://accept.paymob.com/api';
const PAYPAL_BASE_URL = !environment.paypalSandbox
  ? 'https://api-m.paypal.com' 
  : 'https://api-m.sandbox.paypal.com';

  
export const createStripePaymentIntent = async ({ amount, currency, metadata }) => {
  try {
    const paymentIntent = await stripe.paymentIntents.create({
      amount: Math.round(amount * 100), 
     
      currency: currency.toLowerCase(),
      metadata,
      automatic_payment_methods: { enabled: true },
    });

    return {
      clientSecret: paymentIntent.client_secret,
      gatewayPaymentId: paymentIntent.id,
    };
  } catch (error) {
    throw new AppError(`Stripe Error: ${error.message}`, HTTP_STATUS.INTERNAL_SERVER_ERROR);
  }
};

 
export const constructStripeEvent = (req) => {
  const sig = req.headers['stripe-signature'];
  try {
    return stripe.webhooks.constructEvent(req.body, sig, environment.stripe.WEBHOOK_SECRET);
  } catch (err) {
    throw new AppError(`Stripe Webhook Error: ${err.message}`, HTTP_STATUS.BAD_REQUEST);
  }
};

 
const getPaymobAuthToken = async () => {
  try {
    const response = await axios.post(`${PAYMOB_BASE_URL}/auth/tokens`, {
      api_key: environment.paymob.API_KEY,
    });
    return response.data.token;
  } catch (error) {
    throw new AppError('Failed to authenticate with Paymob.', HTTP_STATUS.INTERNAL_SERVER_ERROR);
  }
};

 
export const createPaymobOrderAndKey = async ({ amount, currency, orderId, billingData, integrationId }) => {
  const authToken = await getPaymobAuthToken();
  const amountCents = Math.round(amount * 100); // بالقروش

  try {
     const orderResponse = await axios.post(`${PAYMOB_BASE_URL}/ecommerce/orders`, {
      auth_token: authToken,
      delivery_needed: false,
      amount_cents: amountCents,
      currency: currency,
      merchant_order_id: orderId.toString() + '_' + Date.now(),
      items: [],
    });

    const paymobOrderId = orderResponse.data.id;

     const paymentKeyResponse = await axios.post(`${PAYMOB_BASE_URL}/acceptance/payment_keys`, {
      auth_token: authToken,
      amount_cents: amountCents,
      expiration: 3600,
      order_id: paymobOrderId,
      billing_data: billingData,
      currency: currency,
      integration_id: integrationId,
    });

    return {
      paymobOrderId,
      paymentKey: paymentKeyResponse.data.token,
    };
  } catch (error) {
    throw new AppError(`Paymob Failed: ${error.response?.data?.message || error.message}`, HTTP_STATUS.INTERNAL_SERVER_ERROR);
  }
};

 
export const verifyPaymobHMAC = (queryParams, receivedHmac) => {
  const concatenatedValues = [
    queryParams.amount_cents,
    queryParams.created_at,
    queryParams.currency,
    queryParams.error_occured,
    queryParams.has_parent_transaction,
    queryParams.id,
    queryParams.integration_id,
    queryParams.is_3d_secure,
    queryParams.is_auth,
    queryParams.is_capture,
    queryParams.is_refunded,
    queryParams.is_standalone_payment,
    queryParams.is_voided,
    queryParams.order,
    queryParams.owner,
    queryParams.pending,
    queryParams.source_data_pan,
    queryParams.source_data_sub_type,
    queryParams.source_data_type,
    queryParams.success,
  ].join('');

  const calculatedHmac = crypto
    .createHmac('sha512', environment.paymob.HMAC_SECRET)
    .update(concatenatedValues)
    .digest('hex');

  return calculatedHmac === receivedHmac;
};


 
const getPayPalAccessToken = async () => {
  const auth = Buffer.from(`${environment.paypal.clientId}:${environment.paypal.clientSecret}`).toString('base64');
  try {
    const response = await axios.post(`${PAYPAL_BASE_URL}/v1/oauth2/token`, 'grant_type=client_credentials', {
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
    });
    return response.data.access_token;
  } catch (error) {
    throw new AppError('Failed to authenticate with PayPal.', HTTP_STATUS.INTERNAL_SERVER_ERROR);
  }
};

  
export const createPayPalOrder = async ({ amount, currency, orderId }) => {
  const accessToken = await getPayPalAccessToken();

  try {
    const response = await axios.post(
      `${PAYPAL_BASE_URL}/v2/checkout/orders`,
      {
        intent: 'CAPTURE',
        purchase_units: [
          {
            reference_id: orderId.toString(),
            amount: {
              currency_code: currency,
              value: amount.toFixed(2),
            },
          },
        ],
       application_context: {
  return_url: environment.isProduction 
    ? `${environment.prodAllowedOrigins[0]}/payment/success` 
    : `${environment.devAllowedOrigins[0]}/payment/success`,
  cancel_url: environment.isProduction 
    ? `${environment.prodAllowedOrigins[0]}/payment/cancel` 
    : `${environment.devAllowedOrigins[0]}/payment/cancel`,
},
      },
      {
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      }
    );

    const approvalUrl = response.data.links.find((link) => link.rel === 'approve')?.href;

    return {
      gatewayPaymentId: response.data.id,
      approvalUrl,
    };
  } catch (error) {
    throw new AppError(`PayPal Order Failed: ${error.message}`, HTTP_STATUS.INTERNAL_SERVER_ERROR);
  }
};

// ====================== Redirect checkout (the person is sent to the provider's own page) ======================

// Stripe Checkout: a hosted page. When it is done Stripe sends the person back to successUrl (with the session id) or cancelUrl.
export const createStripeCheckoutSession = async ({ amount, currency, title, email, successUrl, cancelUrl, metadata }) => {
  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    customer_email: email,
    line_items: [{ quantity: 1, price_data: { currency: currency.toLowerCase(), unit_amount: Math.round(amount * 100), product_data: { name: title } } }],
    success_url: successUrl,
    cancel_url: cancelUrl,
    metadata,
    payment_intent_data: { metadata },
  });
  return { id: session.id, url: session.url };
};

export const getStripeCheckoutSession = (sessionId) => stripe.checkout.sessions.retrieve(sessionId);

// PayPal: an order the person approves on PayPal. PayPal then sends them back to returnUrl, where we capture the money.
export const createPayPalCheckout = async ({ amountUsd, reference, returnUrl, cancelUrl }) => {
  const accessToken = await getPayPalAccessToken();
  const { data } = await axios.post(
    `${PAYPAL_BASE_URL}/v2/checkout/orders`,
    {
      intent: 'CAPTURE',
      purchase_units: [{ reference_id: String(reference), amount: { currency_code: 'USD', value: amountUsd.toFixed(2) } }],
      application_context: { brand_name: 'Skillora', user_action: 'PAY_NOW', return_url: returnUrl, cancel_url: cancelUrl },
    },
    { headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' } }
  );
  const approvalUrl = data.links?.find((l) => l.rel === 'approve' || l.rel === 'payer-action')?.href;
  if (!approvalUrl) throw new Error('PayPal did not return an approval link');
  return { id: data.id, url: approvalUrl };
};

// Returns the PayPal order status after trying to capture it ('COMPLETED' means the money is ours)
export const capturePayPalOrder = async (paypalOrderId) => {
  const accessToken = await getPayPalAccessToken();
  const headers = { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' };
  try {
    const { data } = await axios.post(`${PAYPAL_BASE_URL}/v2/checkout/orders/${paypalOrderId}/capture`, {}, { headers });
    return data.status;
  } catch (error) {
    const issue = error.response?.data?.details?.[0]?.issue;
    if (issue === 'ORDER_ALREADY_CAPTURED') return 'COMPLETED';
    if (issue === 'ORDER_NOT_APPROVED') return 'CREATED'; // the person left the PayPal page without approving
    throw error;
  }
};

// Paymob wallet (Vodafone Cash, Orange, Etisalat, ...): the wallet page the person is sent to
export const payWithPaymobWallet = async ({ paymentKey, phone }) => {
  const { data } = await axios.post(`${PAYMOB_BASE_URL}/acceptance/payments/pay`, { source: { identifier: phone, subtype: 'WALLET' }, payment_token: paymentKey });
  const url = data.redirect_url || data.iframe_redirection_url;
  if (!url) throw new Error('Paymob did not return a wallet page');
  return url;
};

// Asks Paymob how the payment ended: { success, pending } (used when the person comes back from the Paymob page)
export const paymobTransactionStatus = async (paymobOrderId) => {
  const authToken = await getPaymobAuthToken();
  const { data } = await axios.post(`${PAYMOB_BASE_URL}/ecommerce/orders/transaction_inquiry`, { auth_token: authToken, order_id: paymobOrderId });
  return { success: data.success === true, pending: data.pending === true };
};
