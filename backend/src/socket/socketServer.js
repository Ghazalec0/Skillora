import { Server } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import redisClient from '../redis/redisClient.js';
import { socketAuth } from './socketAuth.middleware.js';
import { registerChatHandlers } from './chat.handler.js';
import { Dispute } from '../models/Dispute.model.js';
import logger from '../utils/logger.util.js';
 
let io = null;

export const initSocketServer = async (httpServer) => {
   if (!redisClient.isOpen) {
    try {
      await redisClient.connect();
    } catch (err) {
      logger.warn({ message: 'Redis connection for socket failed, proceeding cautiously', error: err.message });
    }
  }

   const pubClient = redisClient.duplicate({
    maxRetriesPerRequest: null,
    enableOfflineQueue: false,
  });
  const subClient = redisClient.duplicate({
    maxRetriesPerRequest: null,
    enableOfflineQueue: false,
  });

  pubClient.on('error', (err) => logger.error({ message: 'Redis Pub Client Error', error: err.message || err }));
  subClient.on('error', (err) => logger.error({ message: 'Redis Sub Client Error', error: err.message || err }));

   try {
    await Promise.all([pubClient.connect(), subClient.connect()]);
    logger.info('Redis Pub/Sub clients for Socket.io connected successfully.');
  } catch (err) {
    logger.error({ message: 'Failed to connect Redis for Socket.io adapter', error: err.message || err });
  }

  io = new Server(httpServer, {
    cors: {
      origin: '*', 
      methods: ['GET', 'POST'],
      credentials: true,
    },
    pingTimeout: 60000,
    pingInterval: 25000,
  });

  io.adapter(createAdapter(pubClient, subClient));

   io.use(socketAuth);

  io.on('connection', (socket) => {
    logger.info(`User connected: ${socket.user.userId} (Socket ID: ${socket.id})`);

     socket.join(`user:${socket.user.userId}`);

     registerChatHandlers(io, socket);

     registerDisputeHandlers(io, socket);

    socket.on('disconnect', (reason) => {
      logger.info(`User disconnected: ${socket.user.userId}, Reason: ${reason}`);
    });

    socket.on('error', (error) => {
      logger.error({ message: 'Socket error encountered', error: error.message || error, userId: socket.user.userId });
    });
  });

  return io;
};

 export const registerDisputeHandlers = (io, socket) => {
   socket.on('join_dispute_room', async ({ disputeId }, callback) => {
    try {
      const dispute = await Dispute.findById(disputeId).exec();
      if (!dispute) {
        if (typeof callback === 'function') return callback({ status: 'error', message: 'Dispute not found' });
        return;
      }

      const userId = socket.user.userId;
      const isAdmin = socket.user.role === 'admin';
      const isParticipant = dispute.client?.toString() === userId || dispute.provider?.toString() === userId;

      if (!isAdmin && !isParticipant) {
        if (typeof callback === 'function') return callback({ status: 'error', message: 'Unauthorized to join this dispute' });
        return;
      }

      socket.join(`dispute_${disputeId}`);
      logger.info(`User ${userId} joined dispute room: dispute_${disputeId}`);

      if (typeof callback === 'function') {
        callback({ status: 'success', message: 'Joined dispute room successfully' });
      }
    } catch (error) {
      logger.error({ message: 'Error in join_dispute_room', error: error.message || error, userId: socket.user.userId });
      if (typeof callback === 'function') callback({ status: 'error', message: 'Internal server error' });
    }
  });

   socket.on('send_dispute_message', async (data, callback) => {
    try {
      const { disputeId, message } = data || {};

      if (!disputeId || !message || typeof message !== 'string' || message.trim() === '') {
        if (typeof callback === 'function') return callback({ status: 'error', message: 'Invalid payload or empty message' });
        return;
      }

       const updatedDispute = await Dispute.findByIdAndUpdate(
        disputeId,
        {
          $push: {
            messages: {
              sender: socket.user.userId,
              senderRole: socket.user.role,
              message: message.trim(),
              createdAt: new Date(),
            },
          },
        },
        { new: true }
      );

      if (!updatedDispute) {
        if (typeof callback === 'function') return callback({ status: 'error', message: 'Dispute not found' });
        return;
      }

      const messagePayload = {
        sender: socket.user.userId,
        senderRole: socket.user.role,
        message: message.trim(),
        createdAt: new Date(),
      };

       io.to(`dispute_${disputeId}`).emit('new_dispute_message', messagePayload);

      if (typeof callback === 'function') {
        callback({ status: 'success', data: messagePayload });
      }
    } catch (error) {
      logger.error({ message: 'Error handling send_dispute_message event', error: error.message || error, userId: socket.user.userId });
      if (typeof callback === 'function') {
        callback({ status: 'error', message: 'Internal server error' });
      }
    }
  });
};

export const getIO = () => {
  if (!io) {
    throw new Error('Socket.io not initialized!');
  }
  return io;
};