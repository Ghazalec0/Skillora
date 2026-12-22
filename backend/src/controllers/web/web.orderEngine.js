import { HTTP_STATUS, MARKETPLACE } from '../../config/constants.js';
import environment from '../../config/environment.js';
import { Order, User, Payment, JobPost, Ticket } from '../../models/index.model.js';
import { escrowQueue, notificationQueue } from '../../queue/index.queue.js';
import {
  capturePayPalOrder, createPayPalCheckout, createPaymobOrderAndKey, createStripeCheckoutSession, getStripeCheckoutSession,
  paymobTransactionStatus, payWithPaymobWallet, verifyPaymobHMAC,
} from '../../utils/payment.util.js';
import { logger } from '../../utils/index.util.js';
import { minDepositOf, recalcTrust, roundMoney } from '../../utils/marketplace.util.js';
import { USER_FIELDS, assertId, fail, isAdmin, sameId } from './web.shared.js';

// One engine for the two ways of hiring: an order sent from a service post, and an order created when a client accepts a proposal.
// Database status:  pending -> accepted -> in_progress -> delivered -> completed   (cancelled / disputed)
// Website status:   brief_sent -> awaiting_payment -> in_escrow -> delivered -> completed   (see webSerializer)

export const withParties = (query) =>
  query
    .populate('client', USER_FIELDS)
    .populate('provider', USER_FIELDS)
    .populate({ path: 'service', populate: { path: 'owner', select: USER_FIELDS } });

export const loadOrder = async (id, req, { allow = ['client', 'provider', 'admin'] } = {}) => {
  assertId(id);
  const order = await withParties(Order.findById(id)).exec();
  if (!order) throw fail('errPerm', HTTP_STATUS.NOT_FOUND);

  const allowed =
    (allow.includes('admin') && isAdmin(req)) ||
    (allow.includes('client') && sameId(order.client, req.user._id)) ||
    (allow.includes('provider') && sameId(order.provider, req.user._id));
  if (!allowed) throw fail('errPerm');
  return order;
};

const setJobStatus = (order, status) => (order.job ? JobPost.findByIdAndUpdate(order.job, { status }).exec() : null);

// Compare-and-set: the change is applied only if the order is still in the expected state
const transition = async (order, expected, update, extraFilter = {}) => {
  const updated = await Order.findOneAndUpdate(
    { _id: order._id, status: { $in: [].concat(expected) }, ...extraFilter },
    update,
    { new: true }
  ).exec();
  if (!updated) throw fail('errPerm');
  return updated;
};

const removeAutoRelease = (orderId) => escrowQueue.remove(`escrow-${orderId}`).catch(() => {});

// What the talent earns from what was paid so far (the platform keeps its commission)
const earningsOf = (order, paid) => roundMoney((paid * order.providerEarnings) / order.totalPrice);

const credit = (userId, amount) => (amount > 0 ? User.findByIdAndUpdate(userId, { $inc: { walletBalance: amount } }).exec() : null);

const logPayout = (order, userId, amount, type, note) => amount > 0 ? Payment.create({ user: userId, order: order._id, amount, type, gateway: 'wallet', status: 'success', metadata: { note, from: 'Skillora admin' } }) : null;
const logRefund = (order, amount, note) => logPayout(order, order.client._id || order.client, amount, 'refund', note);

// ---------------- actions ----------------

export const acceptOrder = async (order, req) => {
  if (!sameId(order.provider, req.user._id)) throw fail('errPerm');
  return transition(order, 'pending', { status: 'accepted' });
};

export const cancelOrder = async (order, req) => {
  if (!sameId(order.client, req.user._id)) throw fail('errPerm');
  // No cancelling after a payment: the money is in escrow and only a dispute can move it
  return transition(order, ['pending', 'accepted'], { status: 'cancelled' }, { paidAmount: { $not: { $gt: 0 } } });
};

export const deliverOrder = async (order, req) => {
  if (!sameId(order.provider, req.user._id)) throw fail('errPerm');

  const releaseMs = environment.autoReleaseHours * 60 * 60 * 1000;
  const updated = await transition(order, 'in_progress', {
    status: 'delivered',
    deliveredAt: new Date(),
    autoReleaseAt: new Date(Date.now() + releaseMs),
  });

  await removeAutoRelease(order._id);
  await escrowQueue.add('auto-release-escrow', { orderId: order._id.toString() }, { delay: releaseMs, jobId: `escrow-${order._id}` });
  await notificationQueue.add('send-order-delivered-notification', {
    clientId: order.client._id || order.client,
    orderId: order._id,
    title: order.title,
  });
  return updated;
};

export const reviseOrder = async (order, req, text) => {
  if (!sameId(order.client, req.user._id)) throw fail('errPerm');
  if (!text || text.trim().length < 5) throw fail('needText', HTTP_STATUS.BAD_REQUEST);

  const updated = await transition(order, 'delivered', {
    status: 'in_progress',
    $unset: { autoReleaseAt: 1 },
    revision: { text: text.trim(), at: new Date(), n: (order.revision?.n || 0) + 1 },
  });
  await removeAutoRelease(order._id);
  return updated;
};

const completeOrder = async (order, update) => {
  const paid = order.paidAmount || 0;
  const done = await transition(order, ['delivered', 'disputed'], update);
  await setJobStatus(order, 'completed');
  await credit(order.provider._id || order.provider, earningsOf(order, paid)); await logPayout(order, order.provider._id || order.provider, earningsOf(order, paid), 'earning', update.disputeDecision ? 'Dispute resolved: released to talent by Skillora admin' : 'Order completed: released from escrow by Skillora');
  await removeAutoRelease(order._id);
  await Promise.all([recalcTrust(order.client._id || order.client), recalcTrust(order.provider._id || order.provider)]);
  return done;
};

export const confirmOrder = async (order, req) => {
  if (!sameId(order.client, req.user._id) || order.status !== 'delivered') throw fail('errPerm');
  if ((order.paidAmount || 0) < order.totalPrice) throw fail('errBalance', HTTP_STATUS.BAD_REQUEST);

  const done = await completeOrder(order, { status: 'completed', paymentStatus: 'fully_released', completedAt: new Date() });
  await notificationQueue.add('order-approved-notification', {
    providerId: order.provider._id || order.provider,
    orderId: order._id,
    totalPrice: order.providerEarnings,
  });
  return done;
};

export const disputeOrder = async (order, req, reason) => {
  const isClient = sameId(order.client, req.user._id);
  const isProvider = sameId(order.provider, req.user._id);
  if (!isClient && !isProvider) throw fail('errPerm');
  if (!reason || reason.trim().length < 10) throw fail('needReason', HTTP_STATUS.BAD_REQUEST);
  if (!['in_progress', 'delivered'].includes(order.status)) throw fail('errPerm');

  const holdMs = MARKETPLACE.DISPUTE_HOLD_DAYS * 24 * 60 * 60 * 1000;
  const updated = await transition(order, order.status, {
    status: 'disputed',
    disputedFrom: order.status,
    disputeBy: isClient ? 'client' : 'provider',
    disputeText: reason.trim(),
    disputeHoldUntil: new Date(Date.now() + holdMs),
  });
  await setJobStatus(order, 'disputed');
  await removeAutoRelease(order._id);

  // The dispute also opens a conference ticket, so the admin sees it in Tickets and can reply to both sides
  const existing = await Ticket.findOne({ order: order._id, type: 'conference', status: { $ne: 'closed' } }).select('_id').lean().exec();
  if (!existing) {
    const title = (order.service?.title || order.title || 'طلب').toString();
    const ticket = await Ticket.create({
      user: req.user._id,
      type: 'conference',
      subject: `نزاع: ${title}`.slice(0, 120),
      status: 'open',
      order: order._id,
      ...(order.job ? { job: order.job._id || order.job } : {}),
      participants: [order.client._id || order.client, order.provider._id || order.provider],
      messages: [{ sender: req.user._id, senderRole: req.user.role, message: reason.trim() }],
    });
    const admins = await User.find({ role: 'admin' }).select('_id').lean().exec();
    const recipients = [...admins.map((a) => a._id), order.client._id || order.client, order.provider._id || order.provider]
      .filter((p, i, all) => !sameId(p, req.user._id) && all.findIndex((q) => sameId(q, p)) === i);
    await Promise.all(recipients.map((p) => notificationQueue.add('ticket-reply-notification', {
      recipientId: p.toString(), ticketId: ticket._id.toString(), subject: ticket.subject, messageSnippet: reason.trim().slice(0, 100),
    }).catch(() => {})));
  }
  return updated;
};

// Admin decision after the hold period: release to the talent, refund the client, or split 50/50
export const resolveDispute = async (order, decision) => {
  if (order.status !== 'disputed') throw fail('errPerm');
  if (!['release', 'refund', 'split'].includes(decision)) throw fail('errPerm', HTTP_STATUS.BAD_REQUEST);

  const paid = order.paidAmount || 0;
  const clientId = order.client._id || order.client;
  const providerId = order.provider._id || order.provider;

  if (decision === 'release') {
    return completeOrder(order, { status: 'completed', paymentStatus: 'fully_released', completedAt: new Date(), disputeDecision: 'release' });
  }

  if (decision === 'refund') {
    const done = await transition(order, 'disputed', { status: 'cancelled', paymentStatus: 'refunded', disputeDecision: 'refund' });
    await setJobStatus(order, 'cancelled');
    await credit(clientId, paid);
    await logRefund(order, paid, 'Dispute resolved in favour of the client');
    await Promise.all([recalcTrust(clientId), recalcTrust(providerId)]);
    return done;
  }

  const refund = roundMoney(paid / 2);
  const done = await transition(order, 'disputed', { status: 'completed', paymentStatus: 'split', completedAt: new Date(), disputeDecision: 'split' });
  await setJobStatus(order, 'completed');
  await credit(clientId, refund);
  const share = roundMoney(earningsOf(order, paid) / 2); await credit(providerId, share); await logRefund(order, refund, 'Dispute split 50/50: refund paid by Skillora admin'); await logPayout(order, providerId, share, 'earning', 'Dispute split 50/50: paid by Skillora admin');
  await Promise.all([recalcTrust(clientId), recalcTrust(providerId)]);
  return done;
};

// ---------------- payment ----------------

// Which ways to pay are really set up on this server (a method without its keys is simply not offered)
export const paymentMethods = () => {
  const { paymob, stripe, paypal } = environment;
  const live = {
    card: !!(paymob.API_KEY && paymob.INTEGRATION_ID_CARD && paymob.IFRAME_ID),
    wallet: !!(paymob.API_KEY && paymob.INTEGRATION_ID_WALLET),
    stripe: !!stripe.SECRET_KEY,
    paypal: !!(paypal.clientId && paypal.clientSecret),
  };
  if (environment.paymentsSandbox) return { card: true, wallet: true, stripe: true, paypal: true, sandbox: true };
  return { ...live, sandbox: false };
};

// Where the provider sends the person back to: the website that made the request (only if it is an allowed origin)
const frontendBase = (req) => {
  const allowed = [...environment.devAllowedOrigins, ...environment.prodAllowedOrigins].filter(Boolean);
  const origin = req.headers.origin;
  return allowed.includes(origin) ? origin : (environment.isProduction ? environment.prodAllowedOrigins[0] : environment.devAllowedOrigins[0]) || allowed[0];
};

const GATEWAY_OF = { card: 'card', wallet: 'wallet', stripe: 'stripe', paypal: 'paypal' };

// The client pays in parts: the first payment is a deposit of at least 25%, the rest is paid when the client wants.
// Every real payment sends the person to the provider's own page (Stripe, PayPal, Paymob card or wallet); the order only
// becomes "paid" after confirmPayment() has checked with the provider that the money really arrived.
export const startPayment = async (order, req, amountInput, opts = {}) => {
  if (!sameId(order.client, req.user._id)) throw fail('errPerm');
  if (!['accepted', 'in_progress', 'delivered'].includes(order.status)) throw fail('errPerm');

  const amount = Number(amountInput);
  const due = roundMoney(order.totalPrice - (order.paidAmount || 0));
  if (!(amount > 0) || amount > due) throw fail('errAmount', HTTP_STATUS.BAD_REQUEST);
  if (!order.paidAmount && amount < minDepositOf(order.totalPrice)) throw fail('errDeposit', HTTP_STATUS.BAD_REQUEST);

  const method = GATEWAY_OF[opts.method] ? opts.method : environment.paymentsSandbox ? 'card' : null;
  if (!method) throw fail('errPayMethod', HTTP_STATUS.BAD_REQUEST);
  if (!paymentMethods()[method]) throw fail('errPayUnavailable', HTTP_STATUS.BAD_REQUEST);
  if (method === 'wallet' && !/^01[0125]\d{8}$/.test(opts.phone || '')) throw fail('errPhone', HTTP_STATUS.BAD_REQUEST);

  const payment = await Payment.create({
    user: req.user._id,
    order: order._id,
    amount,
    currency: 'EGP',
    type: 'payment',
    gateway: GATEWAY_OF[method],
    status: 'pending',
  });

  // Sandbox (only with PAYMENTS_SANDBOX=true): no gateway, the payment succeeds at once, for demos
  if (environment.paymentsSandbox) {
    payment.status = 'success';
    await payment.save();
    logger.info(`[Web Orders] Sandbox payment (${payment._id}) of ${amount} EGP completed for Order (${order._id}).`);
    return { paid: true, paymentId: payment._id };
  }

  const client = order.client._id ? order.client : await User.findById(order.client).select('name email phone').lean().exec();
  const base = frontendBase(req);
  const back = `${base}/payment/result?pid=${payment._id}`;
  const title = order.service?.title || order.title || 'Skillora order';

  try {
    let url;
    if (method === 'stripe') {
      const session = await createStripeCheckoutSession({
        amount, currency: 'EGP', title, email: client.email,
        successUrl: `${back}&session_id={CHECKOUT_SESSION_ID}`, cancelUrl: `${back}&cancelled=1`,
        metadata: { orderId: order._id.toString(), paymentId: payment._id.toString() },
      });
      payment.gatewayPaymentId = session.id; url = session.url;
    } else if (method === 'paypal') {
      const paypal = await createPayPalCheckout({
        amountUsd: roundMoney(amount / environment.egpPerUsd), reference: payment._id, returnUrl: back, cancelUrl: `${back}&cancelled=1`,
      });
      payment.gatewayPaymentId = paypal.id; url = paypal.url;
    } else {
      // Paymob: the card page (iframe) or the mobile wallet page
      const paymob = await createPaymobOrderAndKey({
        amount, currency: 'EGP', orderId: order._id,
        billingData: {
          first_name: client.name?.split(' ')[0] || 'Client', last_name: client.name?.split(' ')[1] || 'User', email: client.email,
          phone_number: opts.phone || client.phone || '01000000000',
          apartment: 'NA', floor: 'NA', street: 'NA', building: 'NA', shipping_method: 'NA', postal_code: 'NA', city: 'Cairo', country: 'EG', state: 'Cairo',
        },
        integrationId: method === 'wallet' ? environment.paymob.INTEGRATION_ID_WALLET : environment.paymob.INTEGRATION_ID_CARD,
      });
      payment.gatewayPaymentId = paymob.paymobOrderId.toString();
      url = method === 'wallet'
        ? await payWithPaymobWallet({ paymentKey: paymob.paymentKey, phone: opts.phone })
        : `https://accept.paymob.com/api/acceptance/iframes/${environment.paymob.IFRAME_ID}?payment_token=${paymob.paymentKey}`;
    }
    await payment.save();
    return { paid: false, paymentId: payment._id, url };
  } catch (error) {
    payment.status = 'failed';
    await payment.save().catch(() => {});
    logger.error(`[Web Orders] ${method} checkout failed for Order (${order._id}): ${error.response?.data ? JSON.stringify(error.response.data) : error.message}`);
    throw fail('errPayFail', HTTP_STATUS.BAD_GATEWAY || 502);
  }
};

// Called when the person comes back from the provider's page. We never trust the browser: the provider is asked directly.
// Returns { status: 'success' | 'pending' | 'failed' | 'cancelled' }
export const confirmPayment = async (req) => {
  const { paymentId, paymob = {}, cancelled } = req.body;
  assertId(paymentId);
  const payment = await Payment.findOne({ _id: paymentId, user: req.user._id, type: 'payment' }).exec();
  if (!payment) throw fail('errPerm', HTTP_STATUS.NOT_FOUND);
  if (payment.status === 'success') return { status: 'success', orderId: payment.order };
  if (payment.status === 'failed') return { status: 'failed', orderId: payment.order };

  let outcome = 'pending';
  try {
    if (payment.gateway === 'stripe') {
      const session = await getStripeCheckoutSession(payment.gatewayPaymentId);
      if (session.payment_status === 'paid' && session.metadata?.paymentId === payment._id.toString()) outcome = 'success';
      else if (session.status === 'expired') outcome = 'failed';
    } else if (payment.gateway === 'paypal') {
      if (!cancelled) outcome = (await capturePayPalOrder(payment.gatewayPaymentId)) === 'COMPLETED' ? 'success' : 'pending';
    } else {
      // Paymob (card / wallet): the callback params are signed (HMAC); otherwise Paymob is asked about the order
      if (paymob.hmac && paymob.order === payment.gatewayPaymentId && verifyPaymobHMAC(paymob, paymob.hmac)) {
        outcome = paymob.success === 'true' ? 'success' : paymob.pending === 'true' ? 'pending' : 'failed';
      } else {
        const r = await paymobTransactionStatus(payment.gatewayPaymentId);
        outcome = r.success ? 'success' : r.pending ? 'pending' : 'pending';
      }
    }
  } catch (error) {
    logger.error(`[Web Orders] confirming payment (${payment._id}) failed: ${error.response?.data ? JSON.stringify(error.response.data) : error.message}`);
    outcome = 'pending';
  }

  if (cancelled && outcome !== 'success') outcome = 'cancelled';
  if (outcome === 'success') {
    payment.status = 'success'; // the Payment model adds the amount to the order's escrow when this save happens
    await payment.save();
    const order = await Order.findById(payment.order).select('client provider').lean().exec();
    if (order) await notificationQueue.add('payment-success-notification', { buyerId: order.client, providerId: order.provider, orderId: payment.order, amount: payment.amount }).catch(() => {});
  }
  return { status: outcome, orderId: payment.order };
};

