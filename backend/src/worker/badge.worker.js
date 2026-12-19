import { createWorker } from './sync.worker.js';
import { User } from '../models/index.model.js';
import { notificationQueue } from '../queue/index.queue.js';
import { evaluateProviderBadges, logger } from '../utils/index.util.js';

const processBadgeEvaluation = async (job) => {
  if (job.name !== 'evaluate-provider-badges') return;

  const targetProviderId = job.data?.providerId;
  logger.info(
    targetProviderId
      ? `[Badge Worker] Evaluating badges for single provider: ${targetProviderId}`
      : '[Badge Worker] Starting periodic evaluation of all provider badges...'
  );

  try {
    const query = { role: 'provider', isActive: true };
    if (targetProviderId) {
      query._id = targetProviderId;
    }

    const providers = await User.find(query).exec();

    if (!providers || providers.length === 0) {
      logger.info('[Badge Worker] No matching active providers found (or target is a client).');
      return { evaluatedCount: 0 };
    }

    let updatedCount = 0;

    for (const provider of providers) {
      const providerId = provider._id;
      const { completedOrdersCount, avgRating, totalReviews } = await evaluateProviderBadges(providerId);

      let currentBadges = [...(provider.badges || [])];
      let hasChanges = false;
      const newlyAwardedBadges = [];

      const shouldHaveTopRated = avgRating >= 4.5 && totalReviews >= 5 && completedOrdersCount >= 5;
      if (shouldHaveTopRated && !currentBadges.includes('Top Rated')) {
        currentBadges.push('Top Rated');
        hasChanges = true;
        newlyAwardedBadges.push('Top Rated');
      } else if (!shouldHaveTopRated && currentBadges.includes('Top Rated')) {
        currentBadges = currentBadges.filter((b) => b !== 'Top Rated');
        hasChanges = true;
      }

      const shouldHaveElite = avgRating >= 4.9 && totalReviews >= 20 && completedOrdersCount >= 25;
      if (shouldHaveElite && !currentBadges.includes('Elite Provider')) {
        currentBadges.push('Elite Provider');
        hasChanges = true;
        newlyAwardedBadges.push('Elite Provider');
      } else if (!shouldHaveElite && currentBadges.includes('Elite Provider')) {
        currentBadges = currentBadges.filter((b) => b !== 'Elite Provider');
        hasChanges = true;
      }

      if (hasChanges) {
        provider.badges = currentBadges;
        await provider.save();
        updatedCount++;

        for (const badgeName of newlyAwardedBadges) {
          await notificationQueue.add('send-badge-awarded-notification', {
            providerId,
            badgeName,
          });
        }

        logger.info(`[Badge Worker] Updated badges for provider (${providerId}): [${currentBadges.join(', ')}]`);
      }
    }

    logger.info(`[Badge Worker] Evaluation completed. Updated badges for ${updatedCount} providers.`);
    return { evaluatedCount: providers.length, updatedCount };
  } catch (error) {
    logger.error(`[Badge Worker Error]: ${error.message}`);
    throw error;
  }
};

export const badgeWorker = createWorker(
  'badge-evaluation-queue',
  processBadgeEvaluation,
  { concurrency: 1 }
);