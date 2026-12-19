import AsyncHandler from 'express-async-handler';
import { HTTP_STATUS, environment } from '../config/index.config.js';
import { Ticket, Order, User, Payment } from '../models/index.model.js';
import { ApiResponse, AppError, logger } from '../utils/index.util.js';
import { getIO } from '../socket/socketServer.js';
import { notificationQueue } from '../queue/index.queue.js';
import { getCursorPagination } from '../middlewares/Pagination.middleware.js';

const ticketPopulate = [
  { path: 'user', select: 'name email avatar role' },
  { path: 'order', select: 'title totalPrice platformFee status paymentStatus' },
];

const isParticipant = (ticket, userId) => {
  const ownerId = ticket.user?._id || ticket.user;
  return ownerId.toString() === userId.toString();
};

const emitToUser = (userId, event, payload) => {
  try {
    const io = getIO();
    io.to(`user:${userId}`).emit(event, payload);
  } catch (socketError) {}
};

const emitToAdmins = async (event, payload) => {
  try {
    const admins = await User.find({ role: 'admin', isActive: true, deletedAt: null })
      .select('_id')
      .lean()
      .exec();
    admins.forEach((admin) => emitToUser(admin._id, event, payload));
  } catch (socketError) {}
};

const getRefundFeeRate = () => {
  const rate = Number(environment.cancellationFeeRate);
  return Number.isFinite(rate) && rate >= 0 && rate <= 1 ? rate : 0.1;
};

// ------------------1- Create Ticket----------------
export const createTicket = AsyncHandler(async (req, res) => {
  const { type, orderId, subject, message } = req.body;
  const userId = req.user._id;

  if (type !== 'support' && !orderId) {
    throw new AppError('A related order is required for this ticket type.', HTTP_STATUS.BAD_REQUEST);
  }

  if (orderId) {
    const order = await Order.findById(orderId).select('client provider status paymentStatus').lean().exec();
    if (!order) {
      throw new AppError('Order not found.', HTTP_STATUS.NOT_FOUND);
    }

    const isClient = order.client?.toString() === userId.toString();
    const isProvider = order.provider?.toString() === userId.toString();

    if (!isClient && !isProvider) {
      throw new AppError('You are not authorized to open a ticket for this order.', HTTP_STATUS.FORBIDDEN);
    }

    if (type === 'cancellation') {
      if (!isClient) {
        throw new AppError('Only the client of the order can request a cancellation.', HTTP_STATUS.FORBIDDEN);
      }

      if (order.paymentStatus !== 'held_in_escrow' || !['accepted', 'in_progress'].includes(order.status)) {
        throw new AppError(
          'A cancellation ticket can only be opened for a paid order that is still in progress.',
          HTTP_STATUS.BAD_REQUEST
        );
      }
    }

    if (type !== 'support') {
      const existingTicket = await Ticket.findOne({
        user: userId,
        order: orderId,
        type,
        status: { $ne: 'closed' },
      })
        .select('_id')
        .lean()
        .exec();

      if (existingTicket) {
        throw new AppError('You already have an active ticket of this type for this order.', HTTP_STATUS.CONFLICT);
      }
    }
  }

  const ticket = await Ticket.create({
    user: userId,
    order: orderId || undefined,
    type,
    subject,
    status: 'open',
    messages: [{ sender: userId, senderRole: req.user.role, message }],
  });

  await ticket.populate(ticketPopulate);

  await emitToAdmins('new_ticket_opened', ticket);

  logger.info(`[Ticket Controller] Ticket (${ticket._id}) of type (${type}) opened by User (${userId}).`);

  res.status(HTTP_STATUS.CREATED).json(
    ApiResponse('Ticket created successfully', { ticket })
  );
});

// ------------------2- Get Tickets----------------
export const getTickets = AsyncHandler(async (req, res) => {
  const isAdmin = req.user.role === 'admin';

  const baseQuery = isAdmin ? {} : { user: req.user._id };

  const paginationResult = await getCursorPagination(Ticket, req.query, {
    baseQuery,
    searchFields: ['subject'],
    allowedFilters: isAdmin ? ['status', 'type', 'user', 'order'] : ['status', 'type', 'order'],
  });

  const populatedTickets = await Ticket.populate(paginationResult.data, ticketPopulate);

  const tickets = populatedTickets.map(({ messages = [], ...ticket }) => ({
    ...ticket,
    messagesCount: messages.length,
    lastMessage: messages[messages.length - 1] || null,
  }));

  res.status(HTTP_STATUS.OK).json(
    ApiResponse('Tickets fetched successfully', {
      tickets,
      pagination: paginationResult.pagination,
    })
  );
});

// ------------------3- Get Ticket By ID----------------
export const getTicketById = AsyncHandler(async (req, res) => {
  const { id } = req.params;

  const ticket = await Ticket.findById(id)
    .populate(ticketPopulate)
    .populate('closedBy', 'name avatar role')
    .populate('messages.sender', 'name avatar role');

  if (!ticket) {
    throw new AppError('Ticket not found', HTTP_STATUS.NOT_FOUND);
  }

  if (req.user.role !== 'admin' && !isParticipant(ticket, req.user._id)) {
    throw new AppError('Unauthorized access to this ticket', HTTP_STATUS.FORBIDDEN);
  }

  res.status(HTTP_STATUS.OK).json(
    ApiResponse('Ticket details fetched successfully', { ticket })
  );
});

// ------------------4- Send Ticket Message----------------
export const sendTicketMessage = AsyncHandler(async (req, res) => {
  const { id } = req.params;
  const { message } = req.body;
  const userId = req.user._id;
  const isAdmin = req.user.role === 'admin';

  const ticket = await Ticket.findById(id).select('user subject status').lean().exec();
  if (!ticket) {
    throw new AppError('Ticket not found', HTTP_STATUS.NOT_FOUND);
  }

  if (!isAdmin && !isParticipant(ticket, userId)) {
    throw new AppError('Unauthorized to send messages in this ticket', HTTP_STATUS.FORBIDDEN);
  }

  const newMessage = {
    sender: userId,
    senderRole: req.user.role,
    message: message.trim(),
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  // The status guard makes sure nobody can write into a ticket that was closed a moment ago
  const updatedTicket = await Ticket.findOneAndUpdate(
    { _id: id, status: { $ne: 'closed' } },
    { $push: { messages: newMessage } },
    { new: true, runValidators: true }
  ).exec();

  if (!updatedTicket) {
    throw new AppError('This ticket is closed and cannot be reopened.', HTTP_STATUS.CONFLICT);
  }

  // The first admin reply moves the ticket from "open" to "in_progress"
  let currentStatus = updatedTicket.status;
  if (isAdmin && currentStatus === 'open') {
    await Ticket.updateOne({ _id: id, status: 'open' }, { status: 'in_progress' }).exec();
    currentStatus = 'in_progress';
  }

  const savedMessage = updatedTicket.messages[updatedTicket.messages.length - 1];
  const payload = { ticketId: id, status: currentStatus, message: savedMessage };

  if (isAdmin) {
    emitToUser(ticket.user, 'new_ticket_message', payload);

    await notificationQueue.add('ticket-reply-notification', {
      recipientId: ticket.user.toString(),
      ticketId: id,
      subject: ticket.subject,
      messageSnippet: newMessage.message.slice(0, 100),
    });
  } else {
    await emitToAdmins('new_ticket_message', payload);
  }

  res.status(HTTP_STATUS.CREATED).json(
    ApiResponse('Ticket message sent successfully', { message: savedMessage, status: currentStatus })
  );
});

// ------------------5- Update Ticket Status (Admin)----------------
export const updateTicketStatus = AsyncHandler(async (req, res) => {
  const { id } = req.params;
  const { status } = req.body;
  const adminId = req.user._id;

  const ticket = await Ticket.findById(id).select('user subject status').lean().exec();
  if (!ticket) {
    throw new AppError('Ticket not found', HTTP_STATUS.NOT_FOUND);
  }

  if (ticket.status === 'closed') {
    throw new AppError('This ticket is closed and cannot be reopened.', HTTP_STATUS.CONFLICT);
  }

  if (ticket.status === status) {
    throw new AppError(`Ticket is already ${status}.`, HTTP_STATUS.BAD_REQUEST);
  }

  const update = { status };
  if (status === 'closed') {
    update.closedBy = adminId;
    update.closedAt = new Date();
  }

  const updatedTicket = await Ticket.findOneAndUpdate(
    { _id: id, status: { $ne: 'closed' } },
    update,
    { new: true, runValidators: true }
  )
    .populate(ticketPopulate)
    .exec();

  if (!updatedTicket) {
    throw new AppError('This ticket is closed and cannot be reopened.', HTTP_STATUS.CONFLICT);
  }

  emitToUser(ticket.user, 'ticket_status_changed', { ticketId: id, status });

  await notificationQueue.add('ticket-status-notification', {
    recipientId: ticket.user.toString(),
    ticketId: id,
    subject: ticket.subject,
    status,
  });

  logger.info(`[Ticket Controller] Ticket (${id}) status changed to (${status}) by Admin (${adminId}).`);

  res.status(HTTP_STATUS.OK).json(
    ApiResponse('Ticket status updated successfully', { ticket: updatedTicket })
  );
});

const getResolvableCancellationTicket = async (id) => {
  const ticket = await Ticket.findById(id).exec();
  if (!ticket) {
    throw new AppError('Ticket not found', HTTP_STATUS.NOT_FOUND);
  }

  if (ticket.type !== 'cancellation') {
    throw new AppError('Only cancellation tickets can be approved or declined.', HTTP_STATUS.BAD_REQUEST);
  }

  if (ticket.isClosed()) {
    throw new AppError('This ticket is closed and cannot be reopened.', HTTP_STATUS.CONFLICT);
  }

  if (!ticket.order) {
    throw new AppError('This cancellation ticket is not linked to an order.', HTTP_STATUS.BAD_REQUEST);
  }

  return ticket;
};

// ------------------6- Approve Cancellation Refund (Admin)----------------
export const approveCancellationRefund = AsyncHandler(async (req, res) => {
  const { id } = req.params;
  const note = req.body?.note?.trim();
  const adminId = req.user._id;

  const ticket = await getResolvableCancellationTicket(id);

  // Cancelling the order is the atomic step that claims the refund, so the same order can never be refunded twice
  const order = await Order.findOneAndUpdate(
    {
      _id: ticket.order,
      client: ticket.user,
      paymentStatus: 'held_in_escrow',
      status: { $in: ['accepted', 'in_progress'] },
    },
    {
      status: 'cancelled',
      paymentStatus: 'refunded',
      cancellationReason: `Cancellation approved by support (ticket ${ticket._id})`,
    },
    { new: true }
  ).exec();

  if (!order) {
    throw new AppError(
      'This order is no longer eligible for a refund. Decline the ticket or close it instead.',
      HTTP_STATUS.CONFLICT
    );
  }

  const feeRate = getRefundFeeRate();
  const administrativeFee = Number((order.totalPrice * feeRate).toFixed(2));
  const refundAmount = Number((order.totalPrice - administrativeFee).toFixed(2));

  try {
    if (refundAmount > 0) {
      await User.findByIdAndUpdate(order.client, { $inc: { walletBalance: refundAmount } }).exec();

      await Payment.create({
        user: order.client,
        order: order._id,
        amount: refundAmount,
        type: 'refund',
        gateway: 'admin_adjustment',
        status: 'success',
        metadata: { ticketId: ticket._id.toString(), administrativeFee, feeRate },
      });
    }

    await Payment.updateMany(
      { order: order._id, type: 'payment', status: 'success' },
      { status: 'refunded' }
    ).exec();

    ticket.messages.push({
      sender: adminId,
      senderRole: 'admin',
      message: `Approved. Refund: ${refundAmount} EGP (price ${order.totalPrice} minus ${Number((feeRate * 100).toFixed(2))}% administrative fee).${note ? ` ${note}` : ''}`,
    });
    ticket.close({ adminId, resolution: 'refund_approved', refundAmount });
    await ticket.save();
  } catch (error) {
    logger.error({
      message: '[Ticket Controller] Refund processing failed after the order was cancelled. Manual reconciliation is required.',
      ticketId: ticket._id.toString(),
      orderId: order._id.toString(),
      refundAmount,
      error: error.message,
    });
    throw error;
  }

  await ticket.populate(ticketPopulate);

  emitToUser(order.client, 'ticket_resolved', { ticketId: id, resolution: 'refund_approved', refundAmount });

  await notificationQueue.add('ticket-resolved-notification', {
    recipientId: order.client.toString(),
    ticketId: id,
    subject: ticket.subject,
    approved: true,
    refundAmount,
    note,
  });

  logger.info(`[Ticket Controller] Cancellation ticket (${id}) approved by Admin (${adminId}). Refund: ${refundAmount}.`);

  res.status(HTTP_STATUS.OK).json(
    ApiResponse('Cancellation approved and the refund was added to the client wallet', { ticket, refundAmount })
  );
});

// ------------------7- Decline Cancellation (Admin)----------------
export const declineCancellation = AsyncHandler(async (req, res) => {
  const { id } = req.params;
  const note = req.body?.note?.trim();
  const adminId = req.user._id;

  const ticket = await getResolvableCancellationTicket(id);

  ticket.messages.push({
    sender: adminId,
    senderRole: 'admin',
    message: `Declined. The order continues as normal.${note ? ` ${note}` : ''}`,
  });
  ticket.close({ adminId, resolution: 'refund_declined' });
  await ticket.save();

  const ownerId = ticket.user.toString();
  await ticket.populate(ticketPopulate);

  emitToUser(ownerId, 'ticket_resolved', { ticketId: id, resolution: 'refund_declined' });

  await notificationQueue.add('ticket-resolved-notification', {
    recipientId: ownerId,
    ticketId: id,
    subject: ticket.subject,
    approved: false,
    note,
  });

  logger.info(`[Ticket Controller] Cancellation ticket (${id}) declined by Admin (${adminId}).`);

  res.status(HTTP_STATUS.OK).json(
    ApiResponse('Cancellation request declined', { ticket })
  );
});

// ------------------8- Ticket Stats (Admin)----------------
export const getTicketStats = AsyncHandler(async (_req, res) => {
  const [byStatus, byType] = await Promise.all([
    Ticket.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Ticket.aggregate([{ $group: { _id: '$type', count: { $sum: 1 } } }]),
  ]);

  const total = byStatus.reduce((sum, item) => sum + item.count, 0);
  const closed = byStatus.find((item) => item._id === 'closed')?.count || 0;

  res.status(HTTP_STATUS.OK).json(
    ApiResponse('Ticket stats fetched successfully', {
      total,
      open: total - closed,
      closed,
      byStatus,
      byType,
    })
  );
});
