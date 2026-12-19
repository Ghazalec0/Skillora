import logger from '../utils/logger.util.js';
import redisClient from '../redis/redisClient.js';
import { Chat ,Message } from '../models/index.model.js';
 import { notificationQueue } from '../queue/index.queue.js';

export const registerChatHandlers = (io, socket) => {
  const verifyChatMembership = async (chatId, userId) => {
    try {
      const cacheKey = `chat:member:${chatId}:${userId}`;
      
       if (redisClient.isOpen) {
        const cachedMembership = await redisClient.get(cacheKey);
        if (cachedMembership === 'true') return true;
        if (cachedMembership === 'false') return false;
      }

       const isMember = await Chat.exists({ _id: chatId, participants: userId });
      
      if (redisClient.isOpen) {
        await redisClient.setEx(cacheKey, 3600, isMember ? 'true' : 'false');
      }
      
      return Boolean(isMember);
    } catch (err) {
      logger.error({ message: 'Error verifying chat membership', error: err.message });
       const isMember = await Chat.exists({ _id: chatId, participants: userId });
      return Boolean(isMember);
    }
  };

  socket.on('join_chat', async (chatId, callback) => {
    try {
      if (!chatId || typeof chatId !== 'string') {
        if (typeof callback === 'function') callback({ status: 'error', message: 'Invalid chatId' });
        return;
      }

      const isAllowed = await verifyChatMembership(chatId, socket.user.userId);
      if (!isAllowed) {
        if (typeof callback === 'function') {
          return callback({ status: 'error', message: 'Unauthorized access to this chat room' });
        }
        return;
      }

      socket.join(`chat:${chatId}`);
      logger.info(`User ${socket.user.userId} joined chat room: chat:${chatId}`);

      if (typeof callback === 'function') {
        callback({ status: 'success', message: 'Joined successfully' });
      }
    } catch (error) {
      logger.error({ message: 'Error in join_chat event', error, userId: socket.user.userId });
      if (typeof callback === 'function') callback({ status: 'error', message: 'Internal server error' });
    }
  });

  socket.on('leave_chat', (chatId) => {
    if (!chatId) return;
    socket.leave(`chat:${chatId}`);
    logger.info(`User ${socket.user.userId} left chat room: chat:${chatId}`);
  });

  socket.on('send_message', async (data, callback) => {
    try {
      const { chatId, messageContent, files } = data || {};

       const hasContent = messageContent && typeof messageContent === 'string' && messageContent.trim() !== '';
      const hasFiles = Array.isArray(files) && files.length > 0;

      if (!chatId || (!hasContent && !hasFiles)) {
        if (typeof callback === 'function') {
          return callback({ status: 'error', message: 'Invalid payload, message content or files required' });
        }
        return;
      }

      if (hasContent && messageContent.length > 3000) {
        if (typeof callback === 'function') {
          return callback({ status: 'error', message: 'Message is too long (Max 3000 characters)' });
        }
        return;
      }

      const isAllowed = await verifyChatMembership(chatId, socket.user.userId);
      if (!isAllowed) {
        if (typeof callback === 'function') {
          return callback({ status: 'error', message: 'You are not a member of this chat' });
        }
        return;
      }

       const savedMessage = await Message.create({
        chat: chatId,
        sender: socket.user.userId,
        content: hasContent ? messageContent.trim() : '',
        files: files || [],
        messageType: hasFiles && !hasContent ? 'media' : 'text',
      });

       const chat = await Chat.findByIdAndUpdate(
        chatId,
        {
          lastMessage: savedMessage._id,
          lastMessageAt: new Date(),
        },
        { new: true }
      );

       socket.to(`chat:${chatId}`).emit('new_message', savedMessage);

       if (chat && chat.participants) {
        const recipientIds = chat.participants.filter(
          (pId) => pId.toString() !== socket.user.userId.toString()
        );

        for (const recipientId of recipientIds) {
          await notificationQueue.add('chat-message-notification', {
            recipientId: recipientId.toString(),
            chatId,
            senderName: socket.user.name || 'User',
            messageSnippet: hasContent ? messageContent.trim().slice(0, 100) : 'Sent an attachment',
          });
        }
      }

      if (typeof callback === 'function') {
        callback({ status: 'success', data: savedMessage });
      }
    } catch (error) {
      logger.error({ message: 'Error handling send_message socket event', error, userId: socket.user.userId });
      if (typeof callback === 'function') {
        callback({ status: 'error', message: 'Internal server error' });
      }
    }
  });
};