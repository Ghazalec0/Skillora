import express from 'express';
import * as proposalController from "../controllers/proposal.controller.js"; 
import { authenticate, authorize, clearCache, cache, upload, validateImageBuffer, validate, withLock } from '../middlewares/index.middleware.js';
import objectIdSchema from '../validation/id.schema.js';
import { createProposalSchema, updateProposalSchema } from '../validation/proposal.schema.js';

const router = express.Router();

router.use(authenticate);

 router.get('/all', cache(180), proposalController.getProposals);

 router.post(
  '/add',
  authorize('provider', 'admin'), 
  withLock((req) => `proposal:${req.user._id}:${req.body.jobPost}`, 3000),
  upload.array('attachments', 3), 
  validateImageBuffer,
  validate(createProposalSchema),
  clearCache('/api/v1/proposals/all'),  
  proposalController.createProposal
);

 router.get('/:id', validate(objectIdSchema, 'params'), cache(180), proposalController.getProposalById);

 router.patch(
  '/:id',
  authorize('provider', 'admin'),  
  validate(objectIdSchema, 'params'),
  withLock((req) => `update-proposal:${req.params.id}`, 3000), 
  upload.array('attachments', 3),
  validateImageBuffer,
  validate(updateProposalSchema),
  clearCache('/api/v1/proposals/all'),
  proposalController.updateProposal
);

  router.delete(
  '/:id', 
  authorize('provider', 'admin'),  
  validate(objectIdSchema, 'params'), 
  withLock((req) => `delete-proposal:${req.params.id}`, 3000),  
  clearCache('/api/v1/proposals/all'), 
  proposalController.deleteProposal
);

export default router;