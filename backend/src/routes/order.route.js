 
import express from 'express';
import * as orderController from "../controllers/order.controller.js"; 
import { authenticate, authorize, clearCache, cache, upload, validateImageBuffer, validate, withLock } from '../middlewares/index.middleware.js';
import objectIdSchema from '../validation/id.schema.js';
import { createOrderSchema, updateOrderSchema } from '../validation/order.schema.js';
import environment from '../config/environment.js';

const router = express.Router();

 router.get('/all', authenticate, cache(60), orderController.getOrders);

 router.post(
  '/add',
  authenticate,
  authorize('client', 'admin'),
  withLock((req) => `order-create:${req.user._id}`, 3000),
  ...(environment.isDevelopment ? [] : [upload.array('attachments', 5), validateImageBuffer]), 
  validateImageBuffer,
  validate(createOrderSchema),
  clearCache('/api/v1/orders/all'),  
  orderController.createServiceOrder
);

 router.get('/:id', authenticate, validate(objectIdSchema, 'params'), cache(60), orderController.getOrderById);

 router.patch(
  '/:id',
  authenticate,
  validate(objectIdSchema, 'params'),
  withLock((req) => `update-order:${req.params.id}`, 3000), 
  ...(environment.isDevelopment ? [] : [upload.array('attachments', 5), validateImageBuffer]),
  validateImageBuffer,
  validate(updateOrderSchema),
  clearCache('/api/v1/orders/all'),
  orderController.updateOrder
);

 router.post(
  '/:id/deliver',
  authenticate,
  authorize('provider', 'admin'),
  validate(objectIdSchema, 'params'),
  withLock((req) => `deliver-order:${req.params.id}`, 3000),
  ...(environment.isDevelopment ? [] : [upload.array('attachments', 5), validateImageBuffer]),
  validateImageBuffer,
  clearCache('/api/v1/orders/all'),
  orderController.deliverOrder
);

 router.post(
  '/:id/approve',
  authenticate,
  authorize('client', 'admin'),
  validate(objectIdSchema, 'params'),
  withLock((req) => `approve-order:${req.params.id}`, 3000),
  clearCache('/api/v1/orders/all'),
  orderController.approveOrder
);

 router.post(
  '/:id/cancel',
  authenticate,
  validate(objectIdSchema, 'params'),
  withLock((req) => `cancel-order:${req.params.id}`, 3000),
  clearCache('/api/v1/orders/all'),
  orderController.cancelOrder
);

export default router;