import AsyncHandler from 'express-async-handler';
import { HTTP_STATUS ,environment} from '../config/index.config.js';
import { Payment ,Order } from '../models/index.model.js';
 import { ApiResponse, AppError } from '../utils/index.util.js';
import { notificationQueue } from '../queue/index.queue.js';
import logger from '../utils/logger.util.js';
import { getCursorPagination } from '../middlewares/Pagination.middleware.js';
 import { Encryption } from '../utils/encryption.util.js';
 import { 
  createStripePaymentIntent, 
  constructStripeEvent, 
  createPaymobOrderAndKey, 
  verifyPaymobHMAC, 
  createPayPalOrder 
} from '../utils/payment.util.js';

 // 1---------- Initialize Payment---------------- 
 export const initializePayment = AsyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { order: orderId, amount, currency, type, gateway } = req.body;

   const order = await Order.findById(orderId).exec();
  if (!order) {
    throw new AppError('Order not found.', HTTP_STATUS.NOT_FOUND);
  }

  if (order.client.toString() !== userId.toString() && req.user.role !== 'admin') {
    throw new AppError('You are not authorized to pay for this order.', HTTP_STATUS.FORBIDDEN);
  }

   if (['held_in_escrow', 'fully_released'].includes(order.paymentStatus)) {
    throw new AppError('This order has already been paid or processed.', HTTP_STATUS.BAD_REQUEST);
  }

   const payment = await Payment.create({
    user: userId,
    order: orderId,
    amount,
    currency: currency || 'EGP',
    type: type || 'payment',
    gateway,
    status: 'pending',
  });

  let gatewayResponseData = { paymentId: payment._id };

   if (gateway === 'stripe') {
    const stripeData = await createStripePaymentIntent({
      amount,
      currency: currency || 'EGP',
      metadata: { orderId: order._id.toString(), paymentId: payment._id.toString() },
    });

    payment.gatewayPaymentId = stripeData.gatewayPaymentId;
    await payment.save();
    gatewayResponseData.clientSecret = stripeData.clientSecret;
  } 
  else if (['paymob', 'card', 'vodafone_cash', 'wallet', 'fawry'].includes(gateway)) {
    let integrationId;
    switch (gateway) {
      case 'card':
      case 'paymob':
        integrationId = environment.paymob.INTEGRATION_ID_CARD;
        break;
      case 'vodafone_cash':
      case 'wallet':
        integrationId = environment.paymob.INTEGRATION_ID_WALLET;
        break;
      case 'fawry':
        integrationId = environment.paymob.INTEGRATION_ID_FAWRY;
        break;
      default:
        integrationId = environment.paymob.INTEGRATION_ID_CARD;
    }

    const billingData = req.user.billingData || {
      first_name: req.user.name?.split(' ')[0] || 'Client',
      last_name: req.user.name?.split(' ')[1] || 'User',
      email: req.user.email,
      phone_number: req.user.phone || '01000000000',
      apartment: 'NA', floor: 'NA', street: 'NA', building: 'NA',
      shipping_method: 'NA', postal_code: 'NA', city: 'Cairo', country: 'EG', state: 'Cairo',
    };

    const paymobData = await createPaymobOrderAndKey({
      amount,
      currency: currency || 'EGP',
      orderId: order._id,
      billingData,
      integrationId,
    });

    payment.gatewayPaymentId = paymobData.paymobOrderId.toString();
    await payment.save();
    gatewayResponseData.paymentKey = paymobData.paymentKey;
  } 
  else if (gateway === 'paypal') {
    const paypalData = await createPayPalOrder({
      amount,
      currency: currency || 'USD',
      orderId: order._id,
    });

    payment.gatewayPaymentId = paypalData.gatewayPaymentId;
    await payment.save();
    gatewayResponseData.approvalUrl = paypalData.approvalUrl;
  } 
  else {
    throw new AppError('Unsupported payment gateway selected.', HTTP_STATUS.BAD_REQUEST);
  }

  logger.info(`[Payment Controller] Payment initialized successfully (${payment._id}) via ${gateway} for order (${orderId}).`);

  res.status(HTTP_STATUS.CREATED).send(
    ApiResponse('Payment initialized successfully.', {
      payment,
      gatewayData: gatewayResponseData,
    })
  );
});

 // 2--------- Get User Payments --------
 export const getUserPayments = AsyncHandler(async (req, res) => {
  const filter = {};
  if (req.user.role !== 'admin') {
    filter.user = req.user._id;
  }

  const paginatedResult = await getCursorPagination(Payment, filter, req.query, {
    populate: [{ path: 'order', select: 'title totalPrice paymentStatus status' }],
    sort: { createdAt: -1 },
  });

  res.status(HTTP_STATUS.OK).send(ApiResponse('Payments retrieved successfully.', paginatedResult));
});

//////////////////////////////////////////////////////
// 3- Get Payment By ID
//////////////////////////////////////////////////////
export const getPaymentById = AsyncHandler(async (req, res) => {
  const payment = await Payment.findById(req.params.id)
    .populate('order', 'title totalPrice paymentStatus status buyer provider')
    .lean()
    .exec();

  if (!payment) throw new AppError('Payment record not found.', HTTP_STATUS.NOT_FOUND);

  const isOwner = payment.user.toString() === req.user._id.toString();
  const isAdmin = req.user.role === 'admin';

  if (!isOwner && !isAdmin) {
    throw new AppError('Not authorized to view this payment record.', HTTP_STATUS.FORBIDDEN);
  }

  res.status(HTTP_STATUS.OK).send(ApiResponse('Payment details retrieved successfully.', payment));
});

//////////////////////////////////////////////////////
// 4- Paymob Webhook Handler
//////////////////////////////////////////////////////
export const paymobWebhook = AsyncHandler(async (req, res) => {
  const queryParams = req.query;
  const receivedHmac = queryParams.hmac;
  const transactionObj = req.body.obj;

  if (receivedHmac && !verifyPaymobHMAC(queryParams, receivedHmac)) {
    logger.warn('[Paymob Webhook] Invalid HMAC signature detected.');
    return res.status(HTTP_STATUS.BAD_REQUEST).send({ error: 'Invalid HMAC signature' });
  }

  if (transactionObj && transactionObj.success === true) {
    const merchantOrderId = transactionObj.order?.merchant_order_id?.split('_')[0];
    const paymobTransactionId = transactionObj.id.toString();

    if (merchantOrderId) {
      const order = await Order.findById(merchantOrderId).exec();
      const payment = await Payment.findOne({ order: merchantOrderId, status: 'pending', gateway: { $in: ['paymob', 'card', 'vodafone_cash', 'wallet', 'fawry'] } }).sort({ createdAt: -1 }).exec();

      if (payment && order && payment.status !== 'success') {
         const encryptedRawResponse = await Encryption({ value: transactionObj });

        payment.status = 'success';
        payment.gatewayPaymentId = paymobTransactionId;
        payment.paymentDetails = { rawResponse: encryptedRawResponse };
        await payment.save();

        order.paymentStatus = 'held_in_escrow';
        if (['pending', 'accepted'].includes(order.status)) order.status = 'in_progress';
        await order.save();

         await notificationQueue.add('payment-success-notification', {
          buyerId: order.client,
          providerId: order.provider,
          orderId: order._id,
          amount: payment.amount,
        });

        logger.info(`[Paymob Webhook] Payment (${payment._id}) marked as success and funds held in escrow for order (${order._id}).`);
      }
    }
  }

  res.status(HTTP_STATUS.OK).send({ received: true });
});

//////////////////////////////////////////////////////
// 5- Stripe Webhook Handler
//////////////////////////////////////////////////////
export const stripeWebhook = AsyncHandler(async (req, res) => {
  const event = constructStripeEvent(req);

  if (event.type === 'payment_intent.succeeded') {
    const paymentIntent = event.data.object;
    const orderId = paymentIntent.metadata?.orderId;
    const paymentId = paymentIntent.metadata?.paymentId;

    if (orderId) {
      const order = await Order.findById(orderId).exec();
      const payment = paymentId 
        ? await Payment.findById(paymentId).exec() 
        : await Payment.findOne({ order: orderId, gateway: 'stripe' }).exec();

      if (payment && order && payment.status !== 'success') {
        const encryptedRawResponse = await Encryption({ value: paymentIntent });

        payment.status = 'success';
        payment.gatewayPaymentId = paymentIntent.id;
        payment.paymentDetails = { rawResponse: encryptedRawResponse };
        await payment.save();

        order.paymentStatus = 'held_in_escrow';
        if (['pending', 'accepted'].includes(order.status)) order.status = 'in_progress';
        await order.save();

        await notificationQueue.add('payment-success-notification', {
          buyerId: order.buyer,
          providerId: order.provider,
          orderId: order._id,
          amount: payment.amount,
        });

        logger.info(`[Stripe Webhook] Payment Intent (${paymentIntent.id}) succeeded, funds held in escrow for order (${order._id}).`);
      }
    }
  }

  res.status(HTTP_STATUS.OK).send({ received: true });
});

//////////////////////////////////////////////////////
// 6- PayPal Webhook Handler
//////////////////////////////////////////////////////
export const paypalWebhook = AsyncHandler(async (req, res) => {
  const event = req.body;

  if (event.event_type === 'PAYMENT.CAPTURE.COMPLETED' || event.event_type === 'CHECKOUT.ORDER.APPROVED') {
    const paypalOrderId = event.resource?.id || event.resource?.supplementary_data?.related_ids?.order_id;

    if (paypalOrderId) {
      const payment = await Payment.findOne({ gatewayPaymentId: paypalOrderId }).exec();
      
      if (payment && payment.status !== 'success') {
        const encryptedRawResponse = await Encryption({ value: event });

        payment.status = 'success';
        payment.paymentDetails = { rawResponse: encryptedRawResponse };
        await payment.save();

        const order = await Order.findById(payment.order).exec();
        if (order) {
          order.paymentStatus = 'held_in_escrow';
          if (['pending', 'accepted'].includes(order.status)) order.status = 'in_progress';
          await order.save();

          await notificationQueue.add('payment-success-notification', {
            buyerId: order.buyer,
            providerId: order.provider,
            orderId: order._id,
            amount: payment.amount,
          });
        }

        logger.info(`[PayPal Webhook] PayPal order (${paypalOrderId}) completed, funds held in escrow.`);
      }
    }
  }

  res.status(HTTP_STATUS.OK).send({ received: true });
});

// The browser comes back here from the Paymob page (card or wallet) when Paymob's "response callback" points at this API.
// The person is sent on to the website's payment result page with every value Paymob added (the website checks them with the server).
export const paymobReturn = (req, res) => {
  const allowed = [...environment.devAllowedOrigins, ...environment.prodAllowedOrigins].filter(Boolean);
  const base = (environment.isProduction ? environment.prodAllowedOrigins[0] : environment.devAllowedOrigins[0]) || allowed[0];
  res.redirect(302, `${base}/payment/result?${new URLSearchParams(req.query).toString()}`);
};
