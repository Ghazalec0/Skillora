import { createWorker } from './sync.worker.js';
import { uploadImages,logger } from '../utils/index.util.js';
 const mediaWorker = createWorker(
  'media-queue',
  async (job) => {
    const { fileBuffers, folderName, userId } = job.data;

    if (!fileBuffers || fileBuffers.length === 0) {
      throw new Error('No file buffers provided for upload job.');
    }

    logger.info(`[Media Worker] Processing upload job ID: ${job.id} for user: ${userId}, Count: ${fileBuffers.length}`);

    const restoredBuffers = fileBuffers.map(buf => Buffer.from(buf.data || buf));

    const uploadResults = await uploadImages(restoredBuffers, folderName);

    logger.info(`[Media Worker] Successfully uploaded and processed images for job ID: ${job.id}`);

    return {
      success: true,
      uploadedCount: uploadResults.length,
      results: uploadResults,
    };
  },
  { 
    concurrency: 2, 
    limiter: {
      max: 10, 
      duration: 1000, 
    }
  }
);

export default mediaWorker;