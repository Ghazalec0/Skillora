import { Worker } from 'bullmq';
import logger from '../utils/logger.util.js';
import { workerConnection } from '../redis/bullConnection.js';

export const createWorker = (queueName, processorFn, customOptions = {}) => {
   const worker = new Worker(queueName, processorFn, {
    connection: workerConnection(),
    concurrency: customOptions.concurrency || 5,  
    // Fewer Redis requests: a hosted Redis with a monthly request limit (Upstash free tier: 500,000) is used up fast by the default polling.
    // The worker waits longer between idle checks (drainDelay, in seconds) and checks stalled jobs every 5 minutes instead of 30 seconds.
    drainDelay: Number(process.env.BULL_DRAIN_DELAY) || 300,
    stalledInterval: Number(process.env.BULL_STALLED_INTERVAL_MS) || 300000,
    lockDuration: 120000,
    ...customOptions,
  });

  worker.on('completed', (job) => {
    logger.info(`[Worker: ${queueName}] Job ${job.id} completed successfully.`);
  });

  worker.on('failed', (job, err) => {
    logger.error({
      message: `[Worker: ${queueName}] Job ${job?.id} failed`,
      error: err.message,
      stack: err.stack,
    });
  });

  return worker;
};
