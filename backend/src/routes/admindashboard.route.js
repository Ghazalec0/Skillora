import express from 'express';
import * as adminController from '../controllers/adminDashboard.controller.js';
import { authenticate, authorize, cache, authLimiter } from '../middlewares/index.middleware.js';

const router = express.Router();

 router.use(authenticate, authorize('admin'), authLimiter);

 router.get(
  '/overview',
  cache(300),
  adminController.getPlatformOverview
);

 router.get(
  '/recent-orders',
  cache(120),
  adminController.getRecentOrders
);

router.get(
  '/recent-reviews',
  cache(120),
  adminController.getRecentReviews
);

 router.get(
  '/top-users',
  cache(300),
  adminController.getTopPerformers
);

router.get(
  '/reports',
  cache(180),
  adminController.getDetailedReports
);

 router.get(
  '/messages-stats',
  cache(300),
  adminController.getMessagesAnalytics
);

router.get(
  '/disputes-stats',
  cache(300),
  adminController.getDisputesAnalytics
);

router.get(
  '/skills-distribution',
  cache(300),
  adminController.getSkillsDistribution
);

export default router;