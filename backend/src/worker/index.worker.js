import logger from '../utils/logger.util.js';
import redisClient from '../redis/redisClient.js';

export const initWorkers = async () => {
  try {
     if (!redisClient.isOpen) {
      await redisClient.connect();
    }

     await new Promise((resolve) => setTimeout(resolve, 1000));

     await import('./email.worker.js');
    await import('./media.worker.js');
    await import('./notification.worker.js');
    await import('./escrow.worker.js');
    await import('./media-delete.worker.js');
    await import('./badge.worker.js');

    logger.info('All background workers have been successfully initialized and started.');
  } catch (error) {
    logger.error({ message: 'Failed to initialize workers', error: error.message || error });
  }
};