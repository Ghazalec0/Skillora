import AsyncHandler from 'express-async-handler';
import { HTTP_STATUS } from '../config/constants.js';
import { Dispute, Order } from '../models/index.model.js';
import { ApiResponse, AppError } from '../utils/index.util.js';
import { getIO } from '../socket/socketServer.js';
import { notificationQueue } from '../queue/index.queue.js';
import { getCursorPagination } from '../middlewares/Pagination.middleware.js';

export const createDispute = AsyncHandler(async (req, res) => {
  const { orderId, respondentId, reason, description } = req.body;
  const userId = req.user._id;

  if (userId.toString() === respondentId) {
    throw new AppError('You cannot open a dispute against yourself', HTTP_STATUS.BAD_REQUEST);
  }

  const order = await Order.findOne({
    _id: orderId,
    $or: [{ client: userId }, { provider: userId }],
  });

  if (!order) {
    throw new AppError('Order not found or unauthorized access to this order', HTTP_STATUS.FORBIDDEN);
  }

  const existingDispute = await Dispute.findOne({ order: orderId });
  if (existingDispute) {
    throw new AppError('A dispute has already been opened for this order', HTTP_STATUS.CONFLICT);
  }

  const dispute = await Dispute.create({
    order: orderId,
    openedBy: userId,
    respondent: respondentId,
    reason,
    description: description.trim(),
    status: 'open',
  });

  await dispute.populate([
    { path: 'openedBy', select: 'name avatar role email' },
    { path: 'respondent', select: 'name avatar role email' },
    { path: 'order', select: 'title totalPrice status' },
  ]);

  try {
    const io = getIO();
    io.to(`user:${respondentId}`).emit('new_dispute_opened', dispute);
  } catch (socketError) {}

  await notificationQueue.add('dispute-opened-notification', {
    recipientId: respondentId.toString(),
    disputeId: dispute._id.toString(),
    openerName: req.user.name || 'User',
    reason,
  });

  res.status(HTTP_STATUS.CREATED).json(
    ApiResponse('Dispute opened successfully', { dispute })
  );
});

export const getUserDisputes = AsyncHandler(async (req, res) => {
  const userId = req.user._id;
  const userRole = req.user.role;

  let baseQuery = {};
  if (userRole !== 'admin') {
    baseQuery = { $or: [{ openedBy: userId }, { respondent: userId }] };
  }

  const paginationResult = await getCursorPagination(Dispute, req.query, {
    baseQuery,
    sortField: 'createdAt',
    sortOrder: 'desc',
    allowedFilters: ['status'],
  });

  const populatedDisputes = await Dispute.populate(paginationResult.data, [
    { path: 'openedBy', select: 'name avatar role' },
    { path: 'respondent', select: 'name avatar role' },
    { path: 'order', select: 'title totalPrice status' },
  ]);

  res.status(HTTP_STATUS.OK).json(
    ApiResponse('Disputes fetched successfully', {
      disputes: populatedDisputes,
      pagination: paginationResult.pagination,
    })
  );
});

export const getDisputeById = AsyncHandler(async (req, res) => {
  const { id } = req.params;
  const userId = req.user._id;
  const userRole = req.user.role;

  const dispute = await Dispute.findById(id)
    .populate('openedBy', 'name avatar role email')
    .populate('respondent', 'name avatar role email')
    .populate('resolvedBy', 'name avatar role')
    .populate('order');

  if (!dispute) {
    throw new AppError('Dispute not found', HTTP_STATUS.NOT_FOUND);
  }

  const isParticipant =
    dispute.openedBy._id.toString() === userId.toString() ||
    dispute.respondent._id.toString() === userId.toString();

  if (userRole !== 'admin' && !isParticipant) {
    throw new AppError('Unauthorized access to this dispute', HTTP_STATUS.FORBIDDEN);
  }

  res.status(HTTP_STATUS.OK).json(
    ApiResponse('Dispute details fetched successfully', { dispute })
  );
});

export const addDisputeEvidence = AsyncHandler(async (req, res) => {
  const { id } = req.params;
  const { description } = req.body;
  const userId = req.user._id;

  const dispute = await Dispute.findById(id);
  if (!dispute) {
    throw new AppError('Dispute not found', HTTP_STATUS.NOT_FOUND);
  }

  const isParticipant =
    dispute.openedBy.toString() === userId.toString() ||
    dispute.respondent.toString() === userId.toString();

  if (!isParticipant) {
    throw new AppError('Unauthorized to add evidence to this dispute', HTTP_STATUS.FORBIDDEN);
  }

  let files = [];
  if (req.files && req.files.length > 0) {
    files = req.files.map((file) => ({
      url: file.path || file.secure_url,
      public_id: file.filename || file.public_id,
    }));
  }

  if (files.length === 0) {
    throw new AppError('At least one evidence file or image is required', HTTP_STATUS.BAD_REQUEST);
  }

  dispute.evidence.push({
    description: description.trim(),
    files,
    submittedBy: userId,
  });

  await dispute.save();

  try {
    const io = getIO();
    io.to(`dispute_${id}`).emit('new_dispute_evidence', {
      disputeId: id,
      evidence: dispute.evidence[dispute.evidence.length - 1],
    });
  } catch (socketError) {}

  const recipientId =
    userId.toString() === dispute.openedBy.toString()
      ? dispute.respondent
      : dispute.openedBy;

  await notificationQueue.add('dispute-evidence-notification', {
    recipientId: recipientId.toString(),
    disputeId: id,
    submitterName: req.user.name || 'User',
  });

  res.status(HTTP_STATUS.CREATED).json(
    ApiResponse('Evidence added successfully', { dispute })
  );
});

export const sendDisputeMessage = AsyncHandler(async (req, res) => {
  const { id } = req.params;
  const { message } = req.body;
  const userId = req.user._id;
  const userRole = req.user.role;

  const dispute = await Dispute.findById(id);
  if (!dispute) {
    throw new AppError('Dispute not found', HTTP_STATUS.NOT_FOUND);
  }

  const isParticipant =
    dispute.openedBy.toString() === userId.toString() ||
    dispute.respondent.toString() === userId.toString();

  if (userRole !== 'admin' && !isParticipant) {
    throw new AppError('Unauthorized to send messages in this dispute', HTTP_STATUS.FORBIDDEN);
  }

  let attachments = [];
  if (req.files && req.files.length > 0) {
    attachments = req.files.map((file) => ({
      url: file.path || file.secure_url,
      public_id: file.filename || file.public_id,
    }));
  }

  const newMessage = {
    sender: userId,
    senderRole: userRole,
    message: message.trim(),
    attachments,
    createdAt: new Date(),
  };

  dispute.messages.push(newMessage);
  await dispute.save();

  try {
    const io = getIO();
    io.to(`dispute_${id}`).emit('new_dispute_message', newMessage);
  } catch (socketError) {}

  const recipientId =
    userId.toString() === dispute.openedBy.toString()
      ? dispute.respondent
      : dispute.openedBy;

  await notificationQueue.add('dispute-message-notification', {
    recipientId: recipientId.toString(),
    disputeId: id,
    senderName: req.user.name || 'User',
    messageSnippet: message.trim().slice(0, 100),
  });

  res.status(HTTP_STATUS.CREATED).json(
    ApiResponse('Dispute message sent successfully', { message: newMessage })
  );
});

export const resolveDispute = AsyncHandler(async (req, res) => {
  const { id } = req.params;
  const { resolutionStatus, resolutionNote } = req.body;
  const adminId = req.user._id;

  const resolvedDispute = await Dispute.resolveDispute({
    disputeId: id,
    adminId,
    resolutionStatus,
    resolutionNote,
  });

  try {
    const io = getIO();
    io.to(`user:${resolvedDispute.openedBy}`).emit('dispute_resolved', resolvedDispute);
    io.to(`user:${resolvedDispute.respondent}`).emit('dispute_resolved', resolvedDispute);
    io.to(`dispute_${id}`).emit('dispute_resolved', resolvedDispute);
  } catch (socketError) {}

  await notificationQueue.add('dispute-resolved-notification', {
    openedById: resolvedDispute.openedBy.toString(),
    respondentId: resolvedDispute.respondent.toString(),
    disputeId: id,
    resolutionStatus,
  });

  res.status(HTTP_STATUS.OK).json(
    ApiResponse('Dispute resolved successfully', { dispute: resolvedDispute })
  );
});