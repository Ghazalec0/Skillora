import AsyncHandler from 'express-async-handler';
import { HTTP_STATUS } from '../config/constants.js';
import { Chat } from '../models/Chat.model.js';
import { ApiResponse, AppError } from '../utils/index.util.js';
import { getIO } from '../socket/socketServer.js';
import { getCursorPagination } from '../middlewares/Pagination.middleware.js';

export const createOrGetChat = AsyncHandler(async (req, res) => {
  const { participants, orderId } = req.body;
  const userId = req.user._id.toString();

  const allParticipants = Array.from(new Set([userId, ...participants]));

  let chat = await Chat.findOne({
    participants: { $all: allParticipants, $size: allParticipants.length },
    ...(orderId ? { order: orderId } : { order: { $exists: false } }),
  })
    .populate('participants', 'name avatar role')
    .populate('order');

  let isNew = false;
  if (!chat) {
    isNew = true;
    chat = await Chat.create({
      participants: allParticipants,
      ...(orderId ? { order: orderId } : {}),
    });
    await chat.populate('participants', 'name avatar role');
    if (orderId) await chat.populate('order');
  }

  try {
    const io = getIO();
    for (const participantId of allParticipants) {
      io.to(`user:${participantId}`).emit(isNew ? 'new_chat_created' : 'chat_accessed', chat);
    }
  } catch (socketError) {}

  res.status(HTTP_STATUS.CREATED).json(
    ApiResponse(isNew ? 'Chat created successfully' : 'Chat retrieved successfully', { chat })
  );
});

export const getUserChats = AsyncHandler(async (req, res) => {
  const userId = req.user._id;

  const paginationResult = await getCursorPagination(Chat, req.query, {
    baseQuery: { participants: userId, isActive: true },
    sortField: 'lastMessageAt',
    sortOrder: 'desc', 
    allowedFilters: [],
  });

  const populatedChats = await Chat.populate(paginationResult.data, [
    { path: 'participants', select: 'name avatar role' },
    { path: 'lastMessage', select: 'content messageType sender createdAt status' },
  ]);

  res.status(HTTP_STATUS.OK).json(
    ApiResponse('User chats fetched successfully', {
      chats: populatedChats,
      pagination: paginationResult.pagination,
    })
  );
});

export const getChatById = AsyncHandler(async (req, res) => {
  const { id } = req.params;
  const userId = req.user._id;

  const chat = await Chat.findOne({ _id: id, participants: userId, isActive: true })
    .populate('participants', 'name avatar role')
    .populate('order');

  if (!chat) {
    throw new AppError('Chat not found or unauthorized access', HTTP_STATUS.FORBIDDEN);
  }

  await Chat.resetUnreadCount(id, userId);

  res.status(HTTP_STATUS.OK).json(
    ApiResponse('Chat details fetched successfully', { chat })
  );
});

export const deactivateChat = AsyncHandler(async (req, res) => {
  const { id } = req.params;
  const userId = req.user._id;

  const chat = await Chat.findOne({ _id: id, participants: userId });
  if (!chat) {
    throw new AppError('Chat not found or unauthorized access', HTTP_STATUS.FORBIDDEN);
  }

  chat.isActive = false;
  await chat.save();

  try {
    const io = getIO();
    for (const participantId of chat.participants) {
      io.to(`user:${participantId.toString()}`).emit('chat_deactivated', { chatId: id });
    }
  } catch (socketError) {}

  res.status(HTTP_STATUS.OK).json(
    ApiResponse('Chat deactivated successfully', { chatId: id })
  );
});
export const activateChat = AsyncHandler(async (req, res) => {
  const { id } = req.params;
  const userId = req.user._id;

  const chat = await Chat.findOne({ _id: id, participants: userId });
  if (!chat) {
    throw new AppError('Chat not found or unauthorized access', HTTP_STATUS.FORBIDDEN);
  }

  chat.isActive = true;
  await chat.save();

  try {
    const io = getIO();
    for (const participantId of chat.participants) {
      io.to(`user:${participantId.toString()}`).emit('chat_activated', { chatId: id });
    }
  } catch (socketError) {}

  res.status(HTTP_STATUS.OK).json(
    ApiResponse('Chat activated successfully', { chatId: id })
  );
});