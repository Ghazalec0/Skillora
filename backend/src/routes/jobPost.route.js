import express from 'express';
import * as jobController from "../controllers/jobPost.controller.js";
import { authenticate, authorize, clearCache, cache, upload, validateImageBuffer, validate, withLock } from '../middlewares/index.middleware.js';
import objectIdSchema from '../validation/id.schema.js';
import { createJobSchema, updateJobSchema } from '../validation/JobPost.schema.js';

const router = express.Router();

router.use(authenticate);

// http://localhost:3000/api/v1/job-post/all 
router.get('/all', cache(300), jobController.getJobs);

// http://localhost:3000/api/v1/job-post/add
router.post(
  '/add',
  authorize('client', 'admin'),
  withLock((req) => `create-job:${req.user._id}`, 3000),
  upload.array('attachments', 5), 
  validateImageBuffer,
  validate(createJobSchema),
  clearCache('/api/v1/jobs/all'),  
  jobController.createJob
);

// http://localhost:3000/api/v1/job-post/6aa73645fc10839d57d4b55a  
router.get('/:id', validate(objectIdSchema, 'params'), cache(300), jobController.getJobById);

// http://localhost:3000/api/v1/job-post/6aa73645fc10839d57d4b55a  
router.patch(
  '/:id',
  authorize('client', 'admin'), 
   validate(objectIdSchema, 'params'),
  withLock((req) => `update-job:${req.params.id}`, 3000), 
   upload.array('attachments', 5),
  validateImageBuffer,
  validate(updateJobSchema),
  clearCache('/api/v1/jobs/all'),
  jobController.updateJob
);

// http://localhost:3000/api/v1/job-post/6aa73645fc10839d57d4b55a  
router.delete(
  '/:id', 
  authorize('client', 'admin'),
  validate(objectIdSchema, 'params'), 
  withLock((req) => `delete-job:${req.params.id}`, 3000), 
   clearCache('/api/v1/jobs/all'), 
  jobController.deleteJob
);

export default router;