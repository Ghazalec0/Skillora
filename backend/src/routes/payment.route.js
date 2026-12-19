import express from 'express';
import * as paymentController from "../controllers/payment.controller.js"; 
import { authenticate, authorize, clearCache, cache, validate, withLock } from '../middlewares/index.middleware.js';
import objectIdSchema from '../validation/id.schema.js';
import { createPaymentSchema } from '../validation/payment.schema.js';

const router = express.Router();

 router.get(
  '/my-payments',
  authenticate,
  cache(60),
  paymentController.getUserPayments
);

 router.get(
  '/:id',
  authenticate,
  validate(objectIdSchema, 'params'),
  cache(60),
  paymentController.getPaymentById
);

 router.post(
  '/initialize',
  authenticate,
  authorize('client', 'admin'),
   withLock((req) => `payment-init:${req.user._id}`, 3000),
  validate(createPaymentSchema),
   clearCache('/api/v1/payment/my-payments'),
  paymentController.initializePayment
);

 

 router.get('/webhook/paymob', paymentController.paymobReturn);

 router.post(
  '/webhook/paymob',
  paymentController.paymobWebhook
);

 router.post(
  '/webhook/stripe',
  paymentController.stripeWebhook
);

 router.post(
  '/webhook/paypal',
  paymentController.paypalWebhook
);

export default router;
 