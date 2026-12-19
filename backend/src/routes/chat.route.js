import express from 'express';
import * as chatController from '../controllers/chat.controller.js';
import { authenticate, validate, withLock } from '../middlewares/index.middleware.js';
import objectIdSchema from '../validation/id.schema.js';
import { createChatSchema   } from '../validation/chat.schema.js';

const router = express.Router();

 router.use(authenticate);

 
router.get(
  '/all',
   chatController.getUserChats
);

 
router.post(
  '/add',
  withLock((req) => `create-chat:${req.user._id}`, 3000), 
   validate(createChatSchema),
  chatController.createOrGetChat
);

 
router.get(
  '/:id',
  validate(objectIdSchema, 'params'),
  chatController.getChatById
);

 
router.patch(
  '/:id/deactivate',
  validate(objectIdSchema, 'params'),
  withLock((req) => `deactivate-chat:${req.params.id}`, 3000),
  chatController.deactivateChat
);

router.patch(
  '/:id/activate',
  validate(objectIdSchema, 'params'),
  withLock((req) => `activate-chat:${req.params.id}`, 3000),
  chatController.activateChat
);
export default router;