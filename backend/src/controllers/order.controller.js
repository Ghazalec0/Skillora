import AsyncHandler from 'express-async-handler';
import { HTTP_STATUS, environment } from '../config/index.config.js';
import { Order, User, Proposal, Service } from '../models/index.model.js';
import { ApiResponse, AppError, logger } from '../utils/index.util.js';
import { mediaQueue, notificationQueue, escrowQueue } from '../queue/index.queue.js';
import { getCursorPagination } from '../middlewares/Pagination.middleware.js';

// 1-----------------getOrders-------------------
export const getOrders = AsyncHandler(async (req, res) => {
  const filter = {};

  if (req.user.role === 'client') {
    filter.$or = [{ client: req.user._id }, { buyer: req.user._id }];
  } else if (req.user.role === 'provider') {
    filter.provider = req.user._id;
  }

  const paginatedResult = await getCursorPagination(Order, filter, req.query, {
    populate: [
      { path: 'client', select: 'name email avatar' },
      { path: 'buyer', select: 'name email avatar' },
      { path: 'provider', select: 'name email avatar skills' },
      { path: 'service', select: 'title price priceType' }
    ],
    sort: { createdAt: -1 },
  });

   const message = paginatedResult.data && paginatedResult.data.length > 0 
    ? 'Orders retrieved successfully.' 
    : 'No orders found.';

  res.status(HTTP_STATUS.OK).send(
    ApiResponse(message, paginatedResult)
  );
});
// 2-----------------createServiceOrder-------------------
export const createServiceOrder = AsyncHandler(async (req, res) => {
  const clientId = req.user._id;
  let { service: serviceId, provider: providerId, proposal: proposalId, totalPrice, title, requirements, milestones, attachments: attachmentsFromJson } = req.body;

  if (proposalId) {
    const proposal = await Proposal.findById(proposalId).exec();
    if (!proposal) {
      throw new AppError('Associated proposal not found.', HTTP_STATUS.NOT_FOUND);
    }
    providerId = proposal.provider;
    if (!totalPrice) {
      totalPrice = proposal.bidAmount;
    }
  }

  if (!serviceId) {
    throw new AppError('Order must be linked to a service.', HTTP_STATUS.BAD_REQUEST);
  }

  const service = await Service.findById(serviceId).exec();
  if (!service || service.hiddenByBan) {
    throw new AppError('Service not found.', HTTP_STATUS.NOT_FOUND);
  }

  const existingActiveOrder = await Order.findOne({
    client: clientId,
    service: serviceId,
    status: { $nin: ['completed', 'cancelled', 'disputed'] }
  }).exec();

  if (existingActiveOrder) {
    throw new AppError('You already have an active order for this service.', HTTP_STATUS.BAD_REQUEST);
  }

  if (!providerId) {
    providerId = service.owner;
  }

  const provider = await User.findById(providerId).select('isActive deletedAt').lean().exec();
  if (provider && (provider.isActive === false || provider.deletedAt)) {
    throw new AppError('This provider is currently unavailable.', HTTP_STATUS.BAD_REQUEST);
  }

  if (!providerId) {
    throw new AppError('This service does not have a valid owner/provider assigned.', HTTP_STATUS.BAD_REQUEST);
  }

  const isAdmin = req.user.role === 'admin';
  if (!isAdmin && clientId.toString() === providerId.toString()) {
    throw new AppError('You cannot create an order with yourself.', HTTP_STATUS.BAD_REQUEST);
  }

  if (!totalPrice) {
    totalPrice = service.price || (service.priceRange && service.priceRange.min) || 0;
  }

  const PLATFORM_FEE_PERCENTAGE = 0.10;
  const platformFee = Number((totalPrice * PLATFORM_FEE_PERCENTAGE).toFixed(2));
  const providerEarnings = Number((totalPrice - platformFee).toFixed(2));

  let attachments = [];

  if (req.files && req.files.length > 0) {
    try {
      const uploadPromises = req.files.map(async (file) => {
        const mediaJob = await mediaQueue.add('upload-image', {
          fileBuffer: file.buffer,
          folder: 'order_attachments',
        });
        
        const result = await mediaJob.finished({ timeout: 15000 }).catch(() => {
          throw new Error('Media upload timed out.');
        });

        if (!result?.url || !result?.public_id) {
          throw new Error('Failed to upload one or more order attachments.');
        }

        return { url: result.url, public_id: result.public_id };
      });

      attachments = await Promise.all(uploadPromises);
    } catch (error) {
      throw new AppError(`Media upload failed: ${error.message}`, HTTP_STATUS.INTERNAL_ERROR);
    }
  } 
  else if (attachmentsFromJson) {
    if (environment.isDevelopment) {
      if (!Array.isArray(attachmentsFromJson)) {
        throw new AppError('Attachments must be an array.', HTTP_STATUS.BAD_REQUEST);
      }
      attachments = attachmentsFromJson;
      logger.warn('[Order Controller] Using JSON attachment payloads in Development mode.');
    } else {
      throw new AppError('Attachments must be uploaded as multipart/form-data files in production.', HTTP_STATUS.BAD_REQUEST);
    }
  }

  const order = await Order.create({
    service: serviceId,
    client: clientId,
    provider: providerId,
    title: title || service.title,
    requirements,
    totalPrice,
    platformFee,
    providerEarnings,
    milestones: milestones || [],  
    attachments: attachments,     
    status: 'pending',
    paymentStatus: 'pending_payment',
  });

  await notificationQueue.add('send-order-created-notification', {
    providerId,
    buyerName: req.user.name,
    orderId: order._id,
    title: order.title,
  });

  logger.info(`[Order Controller] Service order created successfully (${order._id}) between Client (${clientId}) and Provider (${providerId}).`);

  res.status(HTTP_STATUS.CREATED).send(
    ApiResponse('Service order created successfully. Please proceed to payment.', order)
  );
});
//3-----------------getOrderById-------------------

export const getOrderById = AsyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id)
    .populate('client', 'name email avatar phone')
     .populate('provider', 'name email avatar skills phone')
    .populate('service', 'title price')
    .lean()
    .exec();

  if (!order) throw new AppError('Order not found.', HTTP_STATUS.NOT_FOUND);

  const clientId = order.client?._id || order.buyer?._id;
  const providerId = order.provider?._id;

  const isClient = clientId && clientId.toString() === req.user._id.toString();
  const isProvider = providerId && providerId.toString() === req.user._id.toString();
  const isAdmin = req.user.role === 'admin';

  if (!isClient && !isProvider && !isAdmin) {
    throw new AppError('Not authorized to view this order.', HTTP_STATUS.FORBIDDEN);
  }

  res.status(HTTP_STATUS.OK).send(ApiResponse('Order details retrieved successfully.', order));
});
// 4-----------------updateOrder-------------------

export const updateOrder = AsyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id).exec();
  if (!order) throw new AppError('Order not found.', HTTP_STATUS.NOT_FOUND);

  const clientId = order.client  ;
  const isClient = clientId && clientId.toString() === req.user._id.toString();
  const isProvider = order.provider.toString() === req.user._id.toString();
  const isAdmin = req.user.role === 'admin';

  if (!isClient && !isProvider && !isAdmin) {
    throw new AppError('Not authorized to update this order.', HTTP_STATUS.FORBIDDEN);
  }

  let title = req.body.title;
  let requirements = req.body.requirements;
  let totalPrice = req.body.totalPrice;
  let milestones = req.body.milestones;
  let serviceId = req.body.service;
  let status = req.body.status;
  let cancellationReason = req.body.cancellationReason;
  let attachmentsFromJson = req.body.attachments;

  if (typeof milestones === 'string') {
    try {
      milestones = JSON.parse(milestones);
    } catch (err) {
      throw new AppError('Invalid JSON format for milestones.', HTTP_STATUS.BAD_REQUEST);
    }
  }

  if (typeof attachmentsFromJson === 'string') {
    try {
      attachmentsFromJson = JSON.parse(attachmentsFromJson);
    } catch (err) {
      throw new AppError('Invalid JSON format for attachments.', HTTP_STATUS.BAD_REQUEST);
    }
  }

  if (isAdmin) {
    if (title !== undefined) order.title = title;
    if (requirements !== undefined) order.requirements = requirements;
    if (serviceId !== undefined) order.service = serviceId;
    if (milestones !== undefined) order.milestones = milestones;
    if (status !== undefined) order.status = status;
    if (cancellationReason !== undefined) order.cancellationReason = cancellationReason;
    
    if (totalPrice !== undefined) {
      order.totalPrice = Number(totalPrice);
      const PLATFORM_FEE_PERCENTAGE = 0.10;
      order.platformFee = Number((order.totalPrice * PLATFORM_FEE_PERCENTAGE).toFixed(2));
      order.providerEarnings = Number((order.totalPrice - order.platformFee).toFixed(2));
    }
  } 
  else if (isClient) {
    if (title !== undefined) order.title = title;
    if (requirements !== undefined) order.requirements = requirements;
    if (milestones !== undefined) order.milestones = milestones;
    if (cancellationReason !== undefined) order.cancellationReason = cancellationReason;
    if (status !== undefined) order.status = status;
    
    if (totalPrice !== undefined) {
      order.totalPrice = Number(totalPrice);
      const PLATFORM_FEE_PERCENTAGE = 0.10;
      order.platformFee = Number((order.totalPrice * PLATFORM_FEE_PERCENTAGE).toFixed(2));
      order.providerEarnings = Number((order.totalPrice - order.platformFee).toFixed(2));
    }
  } 
  else if (isProvider) {
    if (title !== undefined || requirements !== undefined || totalPrice !== undefined || milestones !== undefined) {
      throw new AppError('Providers are not allowed to modify order requirements, milestones, or pricing.', HTTP_STATUS.FORBIDDEN);
    }
    if (status !== undefined) order.status = status;
    if (cancellationReason !== undefined) order.cancellationReason = cancellationReason;
  }

  if (req.files && req.files.length > 0) {
    try {
      const uploadPromises = req.files.map(async (file) => {
        const mediaJob = await mediaQueue.add('upload-image', {
          fileBuffer: file.buffer,
          folder: 'order_attachments',
        });
        
        const result = await mediaJob.finished({ timeout: 15000 }).catch(() => {
          throw new Error('Media upload timed out.');
        });

        if (!result?.url || !result?.public_id) {
          throw new Error('Failed to upload one or more order attachments.');
        }

        return { url: result.url, public_id: result.public_id };
      });

      order.attachments = await Promise.all(uploadPromises);
    } catch (error) {
      throw new AppError(`Media upload failed: ${error.message}`, HTTP_STATUS.INTERNAL_ERROR);
    }
  } 
  else if (attachmentsFromJson !== undefined) {
    if (!Array.isArray(attachmentsFromJson)) {
      throw new AppError('Attachments must be an array.', HTTP_STATUS.BAD_REQUEST);
    }
    order.attachments = attachmentsFromJson;
  }

  // 🔴 تنبيه Mongoose أن الحقول المعقدة تم تعديلها لتتم عملية الحفظ بنجاح تام
  order.markModified('milestones');
  order.markModified('attachments');

  await order.save();

  logger.info(`[Order Controller] Order (${order._id}) updated successfully by Role (${req.user.role}).`);

  res.status(HTTP_STATUS.OK).send(ApiResponse('Order updated successfully.', order));
});
// 5-----------------deliverOrder-------------------

export const deliverOrder = AsyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id).exec();
  if (!order) throw new AppError('Order not found.', HTTP_STATUS.NOT_FOUND);

  if (order.provider.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
    throw new AppError('Only the assigned provider can deliver this order.', HTTP_STATUS.FORBIDDEN);
  }

  if (!['accepted', 'in_progress'].includes(order.status)) {
    throw new AppError('Order must be accepted or in progress to be delivered.', HTTP_STATUS.BAD_REQUEST);
  }

  order.status = 'delivered';
  order.deliveredAt = new Date();
  order.autoReleaseAt = new Date(Date.now() + environment.autoReleaseHours * 60 * 60 * 1000);

  await order.save();

  await escrowQueue.add(
    'auto-release-escrow',
    { orderId: order._id.toString() },
    {
      delay: environment.autoReleaseHours * 60 * 60 * 1000,
      jobId: `escrow-${order._id}`,
    }
  );

  const recipientId = order.client  ;
  
   await notificationQueue.add('send-order-delivered-notification', {
    buyerId: recipientId,
    orderId: order._id,
    title: order.title,
  });

  logger.info(`[Order Controller] Order (${order._id}) marked as delivered and 7-day escrow delayed job scheduled.`);

  res.status(HTTP_STATUS.OK).send(ApiResponse('Order delivered successfully. Waiting for client review.', order));
});
// 6-----------------approveOrder-------------------

export const approveOrder = AsyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id).exec();
  if (!order) throw new AppError('Order not found.', HTTP_STATUS.NOT_FOUND);

  const clientId = order.client || order.buyer;
  if (clientId.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
    throw new AppError('Only the client can approve and release funds for this order.', HTTP_STATUS.FORBIDDEN);
  }

  if (!['delivered', 'in_progress'].includes(order.status)) {
    throw new AppError('This order cannot be approved in its current state.', HTTP_STATUS.BAD_REQUEST);
  }

  order.status = 'completed';
  order.paymentStatus = 'fully_released';
  order.completedAt = new Date();
  await order.save();

  const earnings = order.providerEarnings || order.totalPrice;
  await User.findByIdAndUpdate(order.provider, {
    $inc: { walletBalance: earnings },
  });

   await notificationQueue.add('order-approved-notification', {
    providerId: order.provider,
    orderId: order._id,
    totalPrice: earnings,
  });

  logger.info(`[Order Controller] Order (${order._id}) approved by client and funds (${earnings}) released to provider wallet.`);

  res.status(HTTP_STATUS.OK).send(ApiResponse('Order approved and funds released successfully.', order));
});
// 7-----------------cancelOrder-------------------

export const cancelOrder = AsyncHandler(async (req, res) => {
  const order = await Order.findById(req.params.id).exec();
  if (!order) throw new AppError('Order not found.', HTTP_STATUS.NOT_FOUND);

  const clientId = order.client  ;
  const isClient = clientId && clientId.toString() === req.user._id.toString();
  const isProvider = order.provider.toString() === req.user._id.toString();
  const isAdmin = req.user.role === 'admin';

  if (!isClient && !isProvider && !isAdmin) {
    throw new AppError('Not authorized to cancel this order.', HTTP_STATUS.FORBIDDEN);
  }

  if (!['pending', 'accepted', 'in_progress'].includes(order.status)) {
    throw new AppError('Cannot cancel an order that has already been delivered or completed.', HTTP_STATUS.BAD_REQUEST);
  }

  const { cancellationReason } = req.body;

  order.status = 'cancelled';
  order.cancellationReason = cancellationReason || undefined;
  order.paymentStatus = ['held_in_escrow', 'pending_payment'].includes(order.paymentStatus) ? 'refunded' : 'failed';
  await order.save();

  const recipientId = isClient ? order.provider : clientId;

  if (recipientId) {
     await notificationQueue.add('send-order-cancelled-notification', {
      recipientId,
      cancelledByName: req.user.name,
      orderId: order._id,
      title: order.title,
      reason: cancellationReason,
    });
  }

  logger.info(`[Order Controller] Order (${order._id}) was cancelled by (${req.user._id}).`);

  res.status(HTTP_STATUS.OK).send(ApiResponse('Order cancelled successfully.', order));
});