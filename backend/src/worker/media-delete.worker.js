import { createWorker } from './sync.worker.js';
import { deleteImages ,logger} from '../utils/index.util.js';
 
const mediaDeleteWorker = createWorker(
  'media-delete-worker',
  async (job) => {
    const { publicIds, userId } = job.data;

    if (!publicIds || publicIds.length === 0) {
      throw new Error('No public IDs provided for deletion job.');
    }

    logger.info(`[Media Delete Worker] Processing delete job ID: ${job.id} for user: ${userId}, Count: ${publicIds.length}`);

    const deleteResult = await deleteImages(publicIds);

    logger.info(`[Media Delete Worker] Successfully deleted images for job ID: ${job.id}`);

    return {
      success: true,
      result: deleteResult,
    };
  },
  { 
    concurrency: 3, 
    limiter: {
      max: 10, 
      duration: 1000, 
    }
  }
);

export default mediaDeleteWorker;