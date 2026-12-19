import express from 'express';
import * as disputeController from '../controllers/dispute.controller.js';
import { authenticate, authorize, upload, validateImageBuffer, validate, withLock } from '../middlewares/index.middleware.js';
import objectIdSchema from '../validation/id.schema.js';
import {
  createDisputeSchema,
  addEvidenceSchema,
  sendDisputeMessageSchema,
  resolveDisputeSchema,
  getDisputesQuerySchema,
} from '../validation/dispute.schema.js';

const router = express.Router();

 router.use(authenticate);

 
 
router.get(
  '/',
  validate(getDisputesQuerySchema, 'query'),
  disputeController.getUserDisputes
);

 
router.post(
  '/add',
  withLock((req) => `create-dispute:${req.user._id}`, 3000),
  validate(createDisputeSchema),
  disputeController.createDispute
);

  
router.get(
  '/:id',
  validate(objectIdSchema, 'params'),
  disputeController.getDisputeById
);

 
router.post(
  '/:id/evidence',
  validate(objectIdSchema, 'params'),
  upload.array('files', 5),
  validateImageBuffer,
  validate(addEvidenceSchema),
  disputeController.addDisputeEvidence
);

 
router.post(
  '/:id/messages',
  validate(objectIdSchema, 'params'),
  upload.array('attachments', 3),
  validateImageBuffer,
  validate(sendDisputeMessageSchema),
  disputeController.sendDisputeMessage
);

 
router.patch(
  '/:id/resolve',
  authorize('admin'),
  validate(objectIdSchema, 'params'),
  validate(resolveDisputeSchema),
  disputeController.resolveDispute
);

export default router;