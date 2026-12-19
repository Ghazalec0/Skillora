 
import express from 'express'
 import * as authController from "../controllers/auth.controller.js";

 
import { authenticate,authLimiter , validate, withLock } from '../middlewares/index.middleware.js'
 
  import * as validation from "../validation/auth.schema.js";
 
const router = express.Router()

router.post('/login', authLimiter, withLock((req) => req.body.email ), validate(validation.loginSchema), authController.login)
// http://localhost:5000/api/v1/auth/login
router.post('/facebooklogin', authLimiter,withLock((req) => req.body.email ), authController.facebookLogin);

router.post('/googlelogin', authLimiter,withLock((req) => req.body.email ), authController.googleLogin);
// http://localhost:5000/api/v1/auth/googlelogin

router.post('/register/send-otp', authLimiter, withLock((req) => req.body.email, 5000), validate(validation.registerSchema), authController.register)
// http://localhost:5000/api/v1/auth/register/send-otp

router.post(
  '/register/verify-otp',
  authLimiter,
   withLock((req) => req.body.email, 5000),
  validate(validation.verifyOtpSchema),
  authController.verifyRegisterOtp,
)
// http://localhost:3000/api/v1/auth/register/verify-otp

router.post('/forgotpassword/resend-otp', authLimiter, withLock((req) => req.body.email, 5000),validate(validation.forgotPasswordSchema), authController.forgotPassword)
// http://localhost:5000/api/v1/auth/forgotpassword/send-otp

router.post(
  '/forgotpassword/verify-otp',
  authLimiter,
  validate(validation.verifyForgotPasswordOtpSchema),
  authController.verifyForgotPasswordOtp,
)
// http://localhost:5000/api/v1/auth/forgotpassword/verify-otp

 
router.post(
  "/change-password",
  authLimiter,
  authenticate,
   validate(validation.changePassword),
  authController.changePassword
);
router.post('/logout', authenticate, authController.logout)
// http://localhost:5000/api/v1/auth/logout

router.post('/logout-all', authenticate, authController.logoutAll)
// http://localhost:5000/api/v1/auth/logout-all

router.post('/refresh', authController.refresh)
// http://localhost:5000/api/v1/auth/refresh
router.get('/sessions', authenticate, authController.getSessions)
// http://localhost:5000/api/v1/auth/sessions

 
 
router.delete(
  '/sessions/:sessionId',
  authenticate,
  validate(validation.deleteSessionParamsSchema, 'params'),
 authController.deleteSession,
)
// http://localhost:5000/api/v1/sessions/:sessionId

export default router