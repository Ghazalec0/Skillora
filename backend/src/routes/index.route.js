 import express from 'express'
import authRoutes from './auth.route.js'
import userRoutes from './user.route.js'
import jobPostRoutes from './jobPost.route.js'
import proposalRoutes from './proposal.route.js'
import serviceRoutes from './service.route.js'
import orderRoutes from './order.route.js'
import admindashboardRoutes from './admindashboard.route.js'

import chatRoutes from './chat.route.js'
import disputeRoutes from './dispute.route.js'
import messageRoutes from './message.route.js'
import paymentRoutes from './payment.route.js'
import reviewRoutes from './review.route.js'
import ticketRoutes from './ticket.route.js'
import webRoutes from './web.route.js'



 
import { HTTP_STATUS } from '../config/constants.js'
 const router= express.Router()

router.get('/health', (_req, res) =>
  res.status(HTTP_STATUS.OK).send({
    status: 'OK',
    timestamp: new Date().toISOString(),
  }),
)

  

 router.use('/auth', authRoutes)
router.use('/job-post', jobPostRoutes)
router.use('/user', userRoutes)

router.use('/proposal', proposalRoutes)
 router.use('/service', serviceRoutes)
  router.use('/order', orderRoutes)

    router.use('/admindashboard', admindashboardRoutes)
router.use('/dispute', disputeRoutes)
router.use('/message', messageRoutes)

router.use('/payment', paymentRoutes)
router.use('/payments', paymentRoutes) // Paymob dashboards are often set with the plural path
router.use('/chat', chatRoutes)
router.use('/review', reviewRoutes)
router.use('/ticket', ticketRoutes)
router.use('/web', webRoutes)



 

export default router