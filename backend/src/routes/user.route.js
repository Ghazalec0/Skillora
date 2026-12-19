 
import express from 'express'
import * as userController from "../controllers/user.controller.js";
 
import { authenticate,clearCache,  cache ,authorize ,upload , validateImageBuffer, validate} from '../middlewares/index.middleware.js'
 import { createUserSchema, updateUserSchema, blockUserSchema } from '../validation/auth.schema.js'
 
 import objectIdSchema from '../validation/id.schema.js'

const router = express.Router()
router.use(authenticate)

// http://localhost:3000/api/v1/user/all
 router.get('/all', authorize('admin'), cache(300),userController.getUsers)

// http://localhost:3000/api/v1/user/deleted
router.get('/deleted', authorize('admin'), userController.getDeletedUsers)

// http://localhost:3000/api/v1/user/profile 
 router.get('/profile', userController.getprofile)

// http://localhost:3000/api/v1/user/add
router.post(
  '/add',
  authorize('admin'),
  upload.single('avatar'),
  validateImageBuffer,
  validate(createUserSchema),
  clearCache('/api/v1/user/all'),  
  userController.createUser,
)

// http://localhost:3000/api/v1/user/6aa73645fc10839d57d4b55a/block
router.patch(
  '/:id/block',
  authorize('admin'),
  validate(objectIdSchema, 'params'),
  validate(blockUserSchema),
  clearCache('/api/v1/user'),
  clearCache('/api/v1/service'),
  clearCache('/api/v1/job-post'),
  userController.blockUser,
)

router.patch(
  '/:id/unblock',
  authorize('admin'),
  validate(objectIdSchema, 'params'),
  clearCache('/api/v1/user'),
  clearCache('/api/v1/service'),
  clearCache('/api/v1/job-post'),
  userController.unblockUser,
)

router.patch(
  '/:id/restore',
  authorize('admin'),
  validate(objectIdSchema, 'params'),
  clearCache('/api/v1/user'),
  clearCache('/api/v1/service'),
  clearCache('/api/v1/job-post'),
  userController.restoreUser,
)

router.delete(
  '/delete-all', 
  authorize('admin'), 
  clearCache('/api/v1/user'),
  clearCache('/api/v1/service'),
  clearCache('/api/v1/job-post'),
  userController.deleteAllUsers
);
// http://localhost:3000/api/v1/user/6aa73645fc10839d57d4b55a
router.get('/:id', authorize('admin'), validate(objectIdSchema, 'params'), cache(300), userController.getUserById)

router.patch(
  '/:id',
  validate(objectIdSchema, 'params'),
  upload.single('avatar'),
  validateImageBuffer,
  validate(updateUserSchema),
  clearCache('/api/v1/user/all'),
   userController.updateUser,
)

router.delete(
  '/:id', 
  authorize('admin'), 
  validate(objectIdSchema, 'params'), 
  clearCache('/api/v1/user'),
  clearCache('/api/v1/service'),
  clearCache('/api/v1/job-post'),
   userController.deleteUser
)

export default router