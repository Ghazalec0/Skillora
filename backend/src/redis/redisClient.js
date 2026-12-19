import { createClient } from 'redis';
import environment from '../config/environment.js';
import logger from '../utils/logger.util.js';

const redisClient = createClient({
  url: environment.redisUrl,
  socket: {
    connectTimeout: 15000, 
    // Keep trying to reconnect (Upstash drops idle connections); never give up for good
    reconnectStrategy: (retries) => Math.min(250 * 2 ** retries, 5000),
     ...(environment.redisUrl?.startsWith('rediss://') && {
      tls: true,
      rejectUnauthorized: false,
    }),
  },
  // Keeps the connection alive so Upstash does not close it while idle
  pingInterval: 30000,
});

redisClient.on('error', (error) => {
  if (
    !error || 
    error.code === 'ETIMEDOUT' || 
    error.name === 'TimeoutError' || 
    error.message?.includes('Timed out') ||
    error.message?.includes('commands-queue')
  ) {
    return;
  }
  logger.error({ message: 'Redis connection error', error: error.message || error });
});

redisClient.on('connect', () => {
  logger.info('Redis connected successfully');
});

redisClient.on('ready', () => {
  logger.info('Redis is ready for commands');
});

redisClient.on('end', () => {
  logger.warn('Redis connection closed.');
});

export const connectRedis = async () => {
  if (redisClient.isOpen) {
    return;
  }

  try {
    // The client keeps reconnecting in the background, so startup never waits more than 15 seconds for it
    let timer;
    await Promise.race([
      redisClient.connect(),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('Redis did not answer in 15s')), 15000); }),
    ]).finally(() => clearTimeout(timer));
  } catch (error) {
    logger.warn({ message: 'Failed to connect to Redis during startup. Running without Redis.', error: error.message });
  }
};

export const disconnectRedis = async () => {
  if (!redisClient.isOpen) {
    return;
  }

  try {
    await redisClient.quit();
    logger.info('Redis disconnected gracefully.');
  } catch (error) {
    logger.error({ message: 'Redis disconnection error', error: error.message });
  }
};

export const safeRedisCall = async (callback) => {
  if (!redisClient.isOpen) {
    logger.warn('[Redis] Client is not connected. Skipping Redis operation.');
    return null;
  }
  try {
    return await callback(redisClient);
  } catch (error) {
    logger.error(`[Redis Operation Error]: ${error.message}`);
    return null;
  }
};

export default redisClient;