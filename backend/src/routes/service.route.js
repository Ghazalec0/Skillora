 

import express from 'express';
import * as serviceController from "../controllers/service.controller.js"; 
import { authenticate, authorize, clearCache, cache, upload, validateImageBuffer, validate, withLock } from '../middlewares/index.middleware.js';
import objectIdSchema from '../validation/id.schema.js';
import { createServiceSchema, updateServiceSchema } from '../validation/service.schema.js';
import environment from '../config/environment.js';

const router = express.Router();

 router.get('/all', cache(180), serviceController.getServices);

 
 router.post(
  '/add',
  authenticate,
  authorize('provider', 'admin'), 
  withLock((req) => `service-create:${req.user._id}`, 3000),
 ...(environment.isDevelopment ? [] : [upload.array('images', 5), validateImageBuffer]), 
   validateImageBuffer,
  validate(createServiceSchema),
  clearCache('/api/v1/service/all'),  
  serviceController.createService
);

 router.get('/:id', validate(objectIdSchema, 'params'), cache(180), serviceController.getServiceById);

 router.patch(
  '/:id',
  authenticate,
  authorize('provider', 'admin'),  
  validate(objectIdSchema, 'params'),
  withLock((req) => `update-service:${req.params.id}`, 3000), 
  upload.array('images', 5),
  validateImageBuffer,
  validate(updateServiceSchema),
  clearCache('/api/v1/service/all'),
  serviceController.updateService
);

 
router.delete(
  '/:id', 
  authenticate,
  authorize('provider', 'admin'),  
  validate(objectIdSchema, 'params'), 
  withLock((req) => `delete-service:${req.params.id}`, 3000),  
  clearCache('/api/v1/service/all'), 
  serviceController.deleteService
);

export default router;