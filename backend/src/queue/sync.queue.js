import { Queue } from 'bullmq';
import { queueConnection } from '../redis/bullConnection.js';
import logger from '../utils/logger.util.js';

const DEFAULT_JOB_OPTIONS = {
  attempts: 3,
  backoff: {
    type: 'exponential',
    delay: 2000,
  },
  removeOnComplete: true,
  removeOnFail: false,
};

export const createQueue = (queueName, customJobOptions = {}) => {
  const queue = new Queue(queueName, {
    connection: queueConnection(),
    defaultJobOptions: {
      ...DEFAULT_JOB_OPTIONS,
      ...customJobOptions,
    },
  });
  // Without a listener an unreachable Redis would print an unhandled error for every retry
  queue.on('error', (error) => logger.warn(`[Queue: ${queueName}] ${error.message}`));
  return queue;
};

// Adds a job, but never waits longer than `ms`. Rejects when Redis is slow or down, so the caller can fall back.
export const addWithTimeout = (queue, name, data, opts, ms = 3000) => {
  let timer;
  return Promise.race([
    queue.add(name, data, opts),
    new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(`Queue "${queue.name}" did not answer in ${ms}ms`)), ms); }),
  ]).finally(() => clearTimeout(timer));
};
