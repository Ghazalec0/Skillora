const originalStderrWrite = process.stderr.write.bind(process.stderr);
process.stderr.write = (chunk, encoding, callback) => {
  const output = chunk.toString();
  if (output.includes('commands-queue.js') || output.includes('TimeoutError')) {
    return true;
   }
  return originalStderrWrite(chunk, encoding, callback);
};

process.on('unhandledRejection', (reason) => {
  if (
    reason &&
    (reason.name === 'TimeoutError' ||
     reason.code === 'ETIMEDOUT' ||
     reason.message?.includes('commands-queue') ||
     reason.message?.includes('Timeout'))
  ) {
    return;
   }
});

process.on('uncaughtException', (error) => {
  if (
    error &&
    (error.name === 'TimeoutError' ||
     error.code === 'ETIMEDOUT' ||
     error.message?.includes('commands-queue') ||
     error.message?.includes('Timeout'))
  ) {
    return;
  }
  console.error(error);
  process.exit(1);
});

import http from 'http';
import { createBullBoard } from '@bull-board/api';
import { BullMQAdapter } from '@bull-board/api/bullMQAdapter';
import { ExpressAdapter } from '@bull-board/express';
import app from './app.js';
import environment from './config/environment.js';
import { connectDatabase, disconnectDatabase } from './db/db.js';
import { connectRedis, disconnectRedis } from './redis/redisClient.js';
import logger from './utils/logger.util.js';
import { liftAllExpiredBans } from './utils/account.util.js';
import {
  notificationQueue,
  emailQueue,
  mediaQueue,
  escrowQueue,
  badgeQueue
} from './queue/index.queue.js';

const startServer = async () => {
  try {
    console.log('[startup] connecting to database...');
    await connectDatabase();
    console.log('[startup] database connected');

    const serverAdapter = new ExpressAdapter();
    serverAdapter.setBasePath('/admin/queues');

    createBullBoard({
      queues: [
        new BullMQAdapter(notificationQueue),
        new BullMQAdapter(emailQueue),
        new BullMQAdapter(mediaQueue),
        new BullMQAdapter(escrowQueue),
        new BullMQAdapter(badgeQueue),
      ],
      serverAdapter,
    });

    app.use('/admin/queues', serverAdapter.getRouter());

    const server = http.createServer(app);

    // Open the port FIRST: the hosting platform kills the app if no port opens
    // within about a minute, so Redis, workers and sockets must never block this
    await new Promise((resolve) => {
      server.listen(environment.port, '0.0.0.0', () => {
        console.log(`[startup] server listening on 0.0.0.0:${environment.port}`);
        logger.info(`  Server running at http://0.0.0.0:${environment.port}`);
        logger.info(`  Bull Board dashboard available at http://0.0.0.0:${environment.port}/admin/queues`);
        resolve();
      });
    });

    // Everything below runs in the background and can never hold the port hostage
    connectRedis()
      .then(async () => {
        console.log('[startup] redis step done, starting socket server...');
        const { initSocketServer } = await import('./socket/socketServer.js');
        await initSocketServer(server);
        console.log('[startup] socket server ready');
      })
      .catch((err) => logger.error({ message: 'Socket server failed to start', error: err.message }));

    (async () => {
      try {
        const { initWorkers } = await import('./worker/index.worker.js');
        if (typeof initWorkers === 'function') {
          await initWorkers();
        }
        console.log('[startup] workers ready');
      } catch (err) {
        logger.error({ message: 'Failed to initialize workers during startup', error: err.message });
      }
    })();

    // A timed ban ends by itself: accounts (and their hidden posts) come back without anyone logging in
    const banSweeper = setInterval(() => {
      liftAllExpiredBans().catch((error) => logger.error({ message: 'Ban sweeper failed', error: error.message }));
    }, 10 * 60 * 1000);
    banSweeper.unref();

    server.on('error', (error) => {
      if (error.code === 'EADDRINUSE') {
        logger.error(
          `Port ${environment.port} is already in use. Please wait a moment for the OS to release it.`,
        );
        process.exit(1);
      } else {
        throw error;
      }
    });

    const shutdown = (signal) => {
      logger.info(`${signal} received. Shutting down gracefully...`);

      const forceShutdown = setTimeout(() => {
        logger.error('Could not close connections in time, forcing shutdown');
        process.exit(1);
      }, 3000);

      server.close(async () => {
        try {
          clearTimeout(forceShutdown);
          await disconnectDatabase();
          await disconnectRedis();
          logger.info('Server, Redis and database connections closed successfully.');
          process.exit(0);
        } catch (error) {
          logger.error({ message: 'Error during shutdown', error });
          process.exit(1);
        }
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
    process.on('SIGUSR2', () => shutdown('SIGUSR2'));

  } catch (error) {
    logger.error({ message: 'Failed to start server', error: error.message || error });
    process.exit(1);
  }
};

startServer();