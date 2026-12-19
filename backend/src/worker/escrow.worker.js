import { createWorker } from './sync.worker.js';
import { Order, User, JobPost } from '../models/index.model.js';
import { notificationQueue } from '../queue/index.queue.js';
import logger from '../utils/logger.util.js';

const processEscrowRelease = async (job) => {
  const { name, data } = job;

  if (name !== 'auto-release-escrow') return;

  const { orderId } = data;
  logger.info(`[Escrow Worker] Processing auto-release job for order ID: ${orderId}`);

  try {
    const order = await Order.findById(orderId).exec();

    if (!order) {
      logger.warn(`[Escrow Worker] Order not found: ${orderId}`);
      return { success: false, reason: 'Order not found' };
    }

     if (order.status === 'delivered' && order.paymentStatus === 'held_in_escrow' && (order.paidAmount || 0) >= order.totalPrice) {
      
      order.status = 'completed';
      order.paymentStatus = 'fully_released';
      order.completedAt = new Date();
      await order.save();

      // An order that came from a job post also completes the job
      if (order.job) await JobPost.updateOne({ _id: order.job }, { status: 'completed' });

      const earnings = order.providerEarnings || order.totalPrice;

       await User.findByIdAndUpdate(order.provider, {
        $inc: { walletBalance: earnings },
      });

       await notificationQueue.add('order-approved-notification', {
        providerId: order.provider,
        orderId: order._id,
        totalPrice: earnings,
      });

      logger.info(`[Escrow Worker] Successfully auto-released funds (${earnings}) for order: ${order._id}`);
      return { success: true, orderId: order._id };
      
    } else {
      logger.warn(`[Escrow Worker] Order ${order._id} is NOT eligible for auto-release. Current status: ${order.status}, Payment: ${order.paymentStatus}`);
      return { success: false, reason: 'Order status changed or disputed, skipped auto-release' };
    }

  } catch (error) {
    logger.error(`[Escrow Worker Error] Failed to process auto-release for order ${orderId}: ${error.message}`);
    throw error;
  }
};

export const escrowWorker = createWorker(
  'order-escrow-queue',
  processEscrowRelease,
  { concurrency: 5 }
);