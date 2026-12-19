import AsyncHandler from 'express-async-handler';
import { HTTP_STATUS } from '../config/constants.js';
import { Message } from '../models/Message.model.js';
import { Chat } from '../models/Chat.model.js';
import { ApiResponse, AppError } from '../utils/index.util.js';
import { getIO } from '../socket/socketServer.js';
import { notificationQueue } from '../queue/index.queue.js';
import { getCursorPagination } from '../middlewares/Pagination.middleware.js';

export const getChatMessages = AsyncHandler(async (req, res) => {
  const { chatId } = req.params;

  const chat = await Chat.findOne({ _id: chatId, participants: req.user._id });
  if (!chat) {
    throw new AppError('Chat not found or unauthorized access', HTTP_STATUS.FORBIDDEN);
  }

  const paginationResult = await getCursorPagination(Message, req.query, {
    baseQuery: { chat: chatId },
    sortField: '_id',
    sortOrder: 'desc',
    allowedFilters: [],
  });

  res.status(HTTP_STATUS.OK).json(
    ApiResponse('Messages fetched successfully', {
      messages: paginationResult.data.reverse(),
      pagination: paginationResult.pagination,
    })
  );
});

export const sendMessage = AsyncHandler(async (req, res) => {
  const { chatId, messageType, content } = req.body;
  const userId = req.user._id;

  const chat = await Chat.findOne({ _id: chatId, participants: userId });
  if (!chat) {
    throw new AppError('Chat not found or unauthorized access', HTTP_STATUS.FORBIDDEN);
  }

  let files = [];
  if (req.files && req.files.length > 0) {
    files = req.files.map((file) => ({
      url: file.path || file.secure_url,
      public_id: file.filename || file.public_id,
      fileType: file.mimetype.startsWith('image') ? 'image' : 'document',
      fileName: file.originalname,
      fileSize: file.size,
    }));
  }

  const hasContent = content && content.trim() !== '';
  const hasFiles = files.length > 0;

  if (!hasContent && !hasFiles) {
    throw new AppError('Message must contain either text content or files', HTTP_STATUS.BAD_REQUEST);
  }

  const savedMessage = await Message.create({
    chat: chatId,
    sender: userId,
    messageType: messageType || (hasFiles && !hasContent ? 'media' : 'text'),
    content: hasContent ? content.trim() : '',
    files,
    status: 'sent',
    readBy: [userId],
  });

  await Chat.findByIdAndUpdate(chatId, { lastMessage: savedMessage._id });
  await Chat.incrementUnreadCounts(chatId, userId);

  await savedMessage.populate('sender', 'name role avatar');

  try {
    const io = getIO();
    io.to(`chat:${chatId}`).emit('new_message', savedMessage);
    
    for (const participantId of chat.participants) {
      if (participantId.toString() !== userId.toString()) {
        io.to(`user:${participantId.toString()}`).emit('chat_updated', {
          chatId,
          lastMessage: savedMessage,
        });
      }
    }
  } catch (socketError) {}

  const recipientIds = chat.participants.filter(
    (pId) => pId.toString() !== userId.toString()
  );

  for (const recipientId of recipientIds) {
    await notificationQueue.add('chat-message-notification', {
      recipientId: recipientId.toString(),
      chatId,
      senderName: req.user.name || 'User',
      messageSnippet: hasContent ? content.trim().slice(0, 100) : 'Sent an attachment',
    });
  }

  res.status(HTTP_STATUS.CREATED).json(
    ApiResponse('Message sent successfully', { message: savedMessage })
  );
});

export const markMessagesAsRead = AsyncHandler(async (req, res) => {
  const { chatId } = req.params;
  const userId = req.user._id;

  const chat = await Chat.findOne({ _id: chatId, participants: userId });
  if (!chat) {
    throw new AppError('Chat not found or unauthorized access', HTTP_STATUS.FORBIDDEN);
  }

  await Message.updateMany(
    { chat: chatId, sender: { $ne: userId }, readBy: { $ne: userId } },
    { $addToSet: { readBy: userId }, $set: { status: 'read' } }
  );

  await Chat.resetUnreadCount(chatId, userId);

  try {
    const io = getIO();
    io.to(`chat:${chatId}`).emit('messages_read', { chatId, userId });
  } catch (socketError) {}

  res.status(HTTP_STATUS.OK).json(
    ApiResponse('Messages marked as read successfully', { chatId })
  );
});

export const deleteMessage = AsyncHandler(async (req, res) => {
  const { id } = req.params;
  const userId = req.user._id;
  const { deleteForEveryone } = req.query;

  const message = await Message.findById(id);
  if (!message) {
    throw new AppError('Message not found', HTTP_STATUS.NOT_FOUND);
  }

  if (deleteForEveryone === 'true') {
    if (message.sender.toString() !== userId.toString()) {
      throw new AppError('You can only delete your own messages for everyone', HTTP_STATUS.FORBIDDEN);
    }
    message.isDeletedForEveryone = true;
    message.content = 'This message was deleted';
    message.files = [];
    await message.save();

    try {
      const io = getIO();
      io.to(`chat:${message.chat}`).emit('message_deleted_for_everyone', { messageId: id });
    } catch (socketError) {}
  } else {
    if (!message.deletedForUsers.includes(userId)) {
      message.deletedForUsers.push(userId);
      await message.save();
    }
  }

  res.status(HTTP_STATUS.OK).json(
    ApiResponse('Message deleted successfully', { messageId: id })
  );
});