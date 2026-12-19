import { User, Order, Review } from '../models/index.model.js';
import { notificationQueue } from '../queue/index.queue.js';
import logger from '../utils/logger.util.js';
 
export const evaluateProviderBadges = async (providerId) => {
   const [completedOrdersCount, reviewStats] = await Promise.all([
    Order.countDocuments({ provider: providerId, status: 'completed' }),
    Review.aggregate([
      { $match: { reviewee: providerId, isActive: true } },
      {
        $group: {
          _id: null,
          avgRating: { $avg: '$rating' },
          totalReviews: { $sum: 1 },
        },
      },
    ]),
  ]);

  const avgRating = reviewStats.length > 0 ? Math.round(reviewStats[0].avgRating * 10) / 10 : 0;
  const totalReviews = reviewStats.length > 0 ? reviewStats[0].totalReviews : 0;

  return { completedOrdersCount, avgRating, totalReviews };
};

export const processBadgeUpdateService = async ({ userId, actionType }) => {
  const provider = await User.findById(userId);
  if (!provider || provider.role !== 'provider') {
    logger.warn(`[Badge Service] Provider not found or invalid role: ${userId}`);
    return { success: false, reason: 'Provider not found' };
  }

  logger.info(`[Badge Service] Processing badge update for provider ${userId} due to action: ${actionType}`);

  try {
     const { completedOrdersCount, avgRating, totalReviews } = await evaluateProviderBadges(userId);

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
      
       for (const badgeName of newlyAwardedBadges) {
        await notificationQueue.add('send-badge-awarded-notification', {
          providerId: userId,
          badgeName,
        });
      }

      logger.info(`[Badge Service] Updated badges for provider (${userId}): [${currentBadges.join(', ')}]`);
    }

    return { success: true, userId, updated: hasChanges, badges: currentBadges };

  } catch (error) {
    logger.error(`[Badge Service Error]: ${error.message}`);
    throw error;
  }
};