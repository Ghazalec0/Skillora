import jwt from 'jsonwebtoken';
import environment from '../config/environment.js';
import redisClient from '../redis/redisClient.js';
import logger from '../utils/logger.util.js';

export const socketAuth = async (socket, next) => {
  try {
    const authHeader = socket.handshake.headers?.authorization || socket.handshake.headers?.Authorization;
    const token = socket.handshake.auth?.token || (authHeader && authHeader.split(' ')[1]);

    if (!token) {
      return next(new Error('Authentication error: Token not provided'));
    }

    const decoded = jwt.verify(token, environment.auth.jwtAccessSecret);

     if (redisClient.isOpen && decoded.sessionId) {
      try {
        const sessionKey = `session:${decoded.sessionId}`; 
        const sessionDataString = await redisClient.get(sessionKey);
        
        if (!sessionDataString) {
          return next(new Error('Authentication error: Session expired or revoked'));
        }

        const sessionData = JSON.parse(sessionDataString);
        if (sessionData.isActive === false) {
          return next(new Error('Authentication error: Account deactivated'));
        }
      } catch (redisErr) {
         logger.error({ message: 'Redis session check failed during socket auth, falling back to JWT only', error: redisErr.message });
      }
    }

    socket.user = decoded;
    next();
  } catch (error) {
    next(new Error('Authentication error: Invalid token'));
  }
};