import express from 'express';
import * as messageController from '../controllers/message.controller.js';
import { 
  authenticate, 
  upload, 
  validateImageBuffer, 
  validate, 
  withLock 
} from '../middlewares/index.middleware.js';
import objectIdSchema from '../validation/id.schema.js';
import { sendMessageSchema, getMessagesQuerySchema } from '../validation/message.schema.js';
import environment from '../config/environment.js';
const router = express.Router();

 router.use(authenticate);
 
router.get(
  '/:chatId',
  validate(objectIdSchema, 'params'),
  validate(getMessagesQuerySchema, 'query'),
  messageController.getChatMessages
);

 
router.post(
  '/add',
  withLock((req) => `send-message:${req.user._id}`, 3000),
   ...(environment?.isDevelopment ? [] : [upload.array('files', 5), validateImageBuffer]),
  validateImageBuffer,
  validate(sendMessageSchema),
  messageController.sendMessage
);

 
router.patch(
  '/:chatId/read',
  validate(objectIdSchema, 'params'),
  messageController.markMessagesAsRead
);

 
router.delete(
  '/:id',
  validate(objectIdSchema, 'params'),
  messageController.deleteMessage
);

export default router;