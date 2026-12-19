import AsyncHandler from 'express-async-handler';
import { HTTP_STATUS } from '../config/constants.js';
import { Review, Order, User } from '../models/index.model.js';
import { ApiResponse, AppError, logger } from '../utils/index.util.js';
import { notificationQueue, badgeQueue } from '../queue/index.queue.js';
import { getCursorPagination } from '../middlewares/Pagination.middleware.js';

export const createReview = AsyncHandler(async (req, res) => {
  const reviewerId = req.user._id;
  const { order: orderId, service, reviewee: revieweeId, rating, comment } = req.body;

  const order = await Order.findById(orderId).exec();
  if (!order) {
    throw new AppError('Order not found.', HTTP_STATUS.NOT_FOUND);
  }

  const clientId = order.client;
  const providerId = order.provider;

  const isClient = clientId && clientId.toString() === reviewerId.toString();
  const isProvider = providerId && providerId.toString() === reviewerId.toString();

  if (!isClient && !isProvider ) {
    throw new AppError('You are not authorized to review this order.', HTTP_STATUS.FORBIDDEN);
  }

  const expectedRevieweeId = isClient ? providerId : clientId;
  if (!expectedRevieweeId || expectedRevieweeId.toString() !== revieweeId.toString()) {
    throw new AppError('Reviewee does not match the other party in this order.', HTTP_STATUS.BAD_REQUEST);
  }

  if (!['completed', 'delivered'].includes(order.status)) {
    throw new AppError('You can only review completed or delivered orders.', HTTP_STATUS.BAD_REQUEST);
  }

  const existingReview = await Review.findOne({ order: orderId, reviewer: reviewerId }).exec();
  if (existingReview) {
    throw new AppError('You have already submitted a review for this order.', HTTP_STATUS.BAD_REQUEST);
  }

  const review = await Review.create({
    order: orderId,
    service: service || undefined,
    reviewer: reviewerId,
    reviewee: revieweeId,
    rating,
    comment,
  });

  await notificationQueue.add('send-review-notification', {
    revieweeId,
    reviewerName: req.user.name,
    rating,
    orderId,
  });

  if (isClient) {
    await badgeQueue.add(
      'evaluate-provider-badges',
      { providerId: revieweeId },
      { jobId: `badge-eval-${revieweeId}-${Date.now()}` }
    );
  }

  logger.info(`[Review Controller] Review created successfully (${review._id}) by ${isClient ? 'Client' : 'Provider'}.`);

  res.status(HTTP_STATUS.CREATED).send(
    ApiResponse('Review added successfully.', review)
  );
});
////////////////////////////////////////////

export const getReviewsByTarget = AsyncHandler(async (req, res) => {
  const { targetId } = req.params;

  const paginatedResult = await getCursorPagination(Review, req.query, {
    baseQuery: {
      $or: [{ reviewee: targetId }, { service: targetId }],
      isActive: true,
    },
    populate: [
      { path: 'reviewer', select: 'name email avatar' },
      { path: 'reviewee', select: 'name email avatar badges averageRating' },
    ],
    sortField: 'createdAt',
    sortOrder: 'desc',
  });

  res.status(HTTP_STATUS.OK).send(
    ApiResponse('Reviews retrieved successfully.', paginatedResult)
  );
});
////////////////////////////////////////////

export const getReviewById = AsyncHandler(async (req, res) => {
  const review = await Review.findById(req.params.id)
    .populate('reviewer', 'name email avatar')
    .populate('reviewee', 'name email avatar badges averageRating')
    .populate('service', 'title price')
    .lean()
    .exec();

  if (!review) {
    throw new AppError('Review not found.', HTTP_STATUS.NOT_FOUND);
  }

  res.status(HTTP_STATUS.OK).send(
    ApiResponse('Review details retrieved successfully.', review)
  );
});
////////////////////////////////////////////

export const updateReview = AsyncHandler(async (req, res) => {
  const review = await Review.findById(req.params.id).exec();
  if (!review) {
    throw new AppError('Review not found.', HTTP_STATUS.NOT_FOUND);
  }

  if (review.reviewer.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
    throw new AppError('Not authorized to update this review.', HTTP_STATUS.FORBIDDEN);
  }

  const { rating, comment, isActive } = req.body;

  if (rating !== undefined) review.rating = rating;
  if (comment !== undefined) review.comment = comment;
  if (isActive !== undefined) review.isActive = isActive;

  await review.save();

  const revieweeUser = await User.findById(review.reviewee).select('role').lean().exec();
  if (revieweeUser?.role === 'provider') {
    await badgeQueue.add(
      'evaluate-provider-badges',
      { providerId: review.reviewee },
      { jobId: `badge-eval-${review.reviewee}-${Date.now()}` }
    );
  }

  logger.info(`[Review Controller] Review (${review._id}) updated successfully.`);

  res.status(HTTP_STATUS.OK).send(
    ApiResponse('Review updated successfully.', review)
  );
});
////////////////////////////////////////////
export const deleteReview = AsyncHandler(async (req, res) => {
  const review = await Review.findById(req.params.id).exec();
  if (!review) {
    throw new AppError('Review not found.', HTTP_STATUS.NOT_FOUND);
  }

  if (review.reviewer.toString() !== req.user._id.toString() && req.user.role !== 'admin') {
    throw new AppError('Not authorized to delete this review.', HTTP_STATUS.FORBIDDEN);
  }

  review.isActive = false;
  await review.save();

  const revieweeUser = await User.findById(review.reviewee).select('role').lean().exec();
  if (revieweeUser?.role === 'provider') {
    await badgeQueue.add(
      'evaluate-provider-badges',
      { providerId: review.reviewee },
      { jobId: `badge-eval-${review.reviewee}-${Date.now()}` }
    );
  }

  logger.info(`[Review Controller] Review (${review._id}) deactivated successfully.`);

  res.status(HTTP_STATUS.OK).send(
    ApiResponse('Review deactivated successfully.', null)
  );
});