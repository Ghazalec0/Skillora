 
import jwt from 'jsonwebtoken';
 import { HTTP_STATUS ,environment } from '../config/index.config.js';

import redisClient from '../redis/redisClient.js';
 import { AppError } from '../utils/AppError.util.js';

export const authenticate = async (req, _, next) => {
  const authHeader = req.headers.authorization;
  let accessToken = null;

  if (authHeader) {
    const parts = authHeader.split(/\s+/);
    if (parts.length >= 2 && parts[0].toLowerCase() === 'bearer') {
      accessToken = parts[1];
    }
  }

  if (!accessToken) {
    return next(new AppError('Not authenticated. Please log in.', HTTP_STATUS.UNAUTHORIZED));
  }

  try {
    req.user = jwt.verify(accessToken, environment.auth.jwtAccessSecret);

     const sessionDataString = await redisClient.get(`rt:${req.user.sessionId}`);
    
    if (!sessionDataString) {
      return next(
        new AppError('Session expired or revoked. Please log in again.', HTTP_STATUS.UNAUTHORIZED),
      );
    }

    const sessionData = JSON.parse(sessionDataString);

    if (sessionData.isActive === false) {
      return next(new AppError('This account has been deactivated.', HTTP_STATUS.UNAUTHORIZED));
    }

     if (sessionData.passwordChangedAt && req.user.iat < sessionData.passwordChangedAt) {
      return next(
        new AppError('User recently changed password! Please log in again.', HTTP_STATUS.UNAUTHORIZED)
      );
    }

    return next();
  } catch (error) {
    return next(
      new AppError('Invalid or expired token. Please log in.', HTTP_STATUS.UNAUTHORIZED, {
        cause: error,
      }),
    );
  }
};

export const authorize = (...allowedRoles) => {
  return (req, _res, next) => {
    if (!allowedRoles.includes(req.user?.role)) {
      return next(
        new AppError('You do not have permission to perform this action.', HTTP_STATUS.FORBIDDEN),
      );
    }
    next();
  };
};