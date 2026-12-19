import express from 'express';
import * as ticketController from '../controllers/ticket.controller.js';
import { authenticate, authorize, validate, withLock } from '../middlewares/index.middleware.js';
import objectIdSchema from '../validation/id.schema.js';
import {
  createTicketSchema,
  sendTicketMessageSchema,
  updateTicketStatusSchema,
  resolveCancellationSchema,
  getTicketsQuerySchema,
} from '../validation/ticket.schema.js';

const router = express.Router();

router.use(authenticate);

// http://localhost:5000/api/v1/ticket
router.get(
  '/',
  validate(getTicketsQuerySchema, 'query'),
  ticketController.getTickets
);

// http://localhost:5000/api/v1/ticket/add
router.post(
  '/add',
  authorize('client', 'provider'),
  withLock((req) => `create-ticket:${req.user._id}`, 3000),
  validate(createTicketSchema),
  ticketController.createTicket
);

// http://localhost:5000/api/v1/ticket/stats
router.get(
  '/stats',
  authorize('admin'),
  ticketController.getTicketStats
);

// http://localhost:5000/api/v1/ticket/6aa73645fc10839d57d4b55a
router.get(
  '/:id',
  validate(objectIdSchema, 'params'),
  ticketController.getTicketById
);

router.post(
  '/:id/messages',
  validate(objectIdSchema, 'params'),
  withLock((req) => `ticket-message:${req.params.id}:${req.user._id}`, 1500),
  validate(sendTicketMessageSchema),
  ticketController.sendTicketMessage
);

router.patch(
  '/:id/status',
  authorize('admin'),
  validate(objectIdSchema, 'params'),
  withLock((req) => `ticket-status:${req.params.id}`, 3000),
  validate(updateTicketStatusSchema),
  ticketController.updateTicketStatus
);

router.patch(
  '/:id/approve-refund',
  authorize('admin'),
  validate(objectIdSchema, 'params'),
  withLock((req) => `resolve-ticket:${req.params.id}`, 5000),
  validate(resolveCancellationSchema),
  ticketController.approveCancellationRefund
);

router.patch(
  '/:id/decline',
  authorize('admin'),
  validate(objectIdSchema, 'params'),
  withLock((req) => `resolve-ticket:${req.params.id}`, 5000),
  validate(resolveCancellationSchema),
  ticketController.declineCancellation
);

export default router;
