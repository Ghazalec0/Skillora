import express from 'express';
import * as reviewController from "../controllers/review.controller.js"; 
import { authenticate, authorize, clearCache, cache, validate, withLock } from '../middlewares/index.middleware.js';
import objectIdSchema from '../validation/id.schema.js';
import { createReviewSchema, updateReviewSchema } from '../validation/review.schema.js';

const router = express.Router();

 router.get('/target/:targetId', cache(60), validate(objectIdSchema, 'params'), reviewController.getReviewsByTarget);

 router.post(
  '/add',
  authenticate,
   withLock((req) => `review-create:${req.user._id}-${req.body.order}`, 3000),
  validate(createReviewSchema),
  clearCache('/api/v1/review'), 
   reviewController.createReview
);

 router.get('/:id', validate(objectIdSchema, 'params'), cache(60), reviewController.getReviewById);

 router.patch(
  '/:id',
  authenticate,
  validate(objectIdSchema, 'params'),
  withLock((req) => `update-review:${req.params.id}`, 3000),
  validate(updateReviewSchema),
  clearCache('/api/v1/review'),
  reviewController.updateReview
);

 router.delete(
  '/:id',
  authenticate,
  validate(objectIdSchema, 'params'),
  withLock((req) => `delete-review:${req.params.id}`, 3000),
  clearCache('/api/v1/review'),
  reviewController.deleteReview
);

export default router;