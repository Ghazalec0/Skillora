import AsyncHandler from 'express-async-handler';
import { HTTP_STATUS } from '../config/constants.js';
import { JobPost, User, Proposal, Dispute, Chat, Review, Order, Ticket } from '../models/index.model.js';
import { ApiResponse } from '../utils/index.util.js';

const getTopUsersByAggregation = async (Model, groupField, countAlias, matchStage = {}) => {
  const pipeline = [];
  
  if (Object.keys(matchStage).length > 0) {
    pipeline.push({ $match: matchStage });
  }

  pipeline.push(
    { $group: { _id: `$${groupField}`, [countAlias]: { $sum: 1 } } },
    { $sort: { [countAlias]: -1 } },
    { $limit: 10 },
    {
      $lookup: {
        from: 'users',
        localField: '_id',
        foreignField: '_id',
        as: 'userInfo',
      },
    },
    { $unwind: '$userInfo' },
    {
      $project: {
        _id: 1,
        [countAlias]: 1,
        'userInfo.name': 1,
        'userInfo.email': 1,
        'userInfo.avatar': 1,
        'userInfo.role': 1,
      },
    }
  );

  return Model.aggregate(pipeline);
};

const groupAndCountByField = async (Model, field, matchStage = {}) => {
  const pipeline = [];
  
  if (Object.keys(matchStage).length > 0) {
    pipeline.push({ $match: matchStage });
  }

  pipeline.push({
    $group: {
      _id: `$${field}`,
      count: { $sum: 1 },
    },
  });

  return Model.aggregate(pipeline);
};

const fetchRecentRecords = async (Model, populateFields = [], limit = 10) => {
  let query = Model.find({}).sort({ createdAt: -1 }).limit(limit).lean();

  populateFields.forEach(({ path, select }) => {
    query = query.populate(path, select || 'name email avatar');
  });

  return query;
};

export const getPlatformOverview = AsyncHandler(async (req, res) => {
  const [
    totalUsers,
    totalProviders,
    totalClients,
    totalJobs,
    openJobs,
    totalProposals,
    activeDisputes,
    totalChats,
    blockedUsers,
    deletedUsers,
    openTickets,
  ] = await Promise.all([
    User.countDocuments({ deletedAt: null }),
    User.countDocuments({ role: 'provider', deletedAt: null }),
    User.countDocuments({ role: 'client', deletedAt: null }),
    JobPost.countDocuments({}),
    JobPost.countDocuments({ status: 'open' }),
    Proposal.countDocuments({}),
    Dispute.countDocuments({ status: { $in: ['open', 'under_review'] } }),
    Chat.countDocuments({ isActive: true }),
    User.countDocuments({ isActive: false, deletedAt: null }),
    User.countDocuments({ deletedAt: { $ne: null } }),
    Ticket.countDocuments({ status: { $ne: 'closed' } }),
  ]);

  const overviewStats = {
    users: { total: totalUsers, providers: totalProviders, clients: totalClients, blocked: blockedUsers, deleted: deletedUsers },
    tickets: { open: openTickets },
    jobs: { total: totalJobs, open: openJobs, closed: totalJobs - openJobs },
    proposals: { total: totalProposals },
    disputes: { active: activeDisputes },
    chats: { active: totalChats },
  };

  res.status(HTTP_STATUS.OK).send(
    ApiResponse('Platform overview analytics retrieved successfully.', overviewStats)
  );
});

export const getTopPerformers = AsyncHandler(async (req, res) => {
  const [topProviders, topClients] = await Promise.all([
    getTopUsersByAggregation(Proposal, 'provider', 'acceptedProposalsCount', { status: 'accepted' }),
    getTopUsersByAggregation(JobPost, 'client', 'totalJobsPosted'),
  ]);

  res.status(HTTP_STATUS.OK).send(
    ApiResponse('Top performers retrieved successfully.', { topProviders, topClients })
  );
});

export const getDetailedReports = AsyncHandler(async (req, res) => {
  const { startDate, endDate } = req.query;

  const dateFilter = {};
  if (startDate || endDate) {
    dateFilter.createdAt = {};
    if (startDate) dateFilter.createdAt.$gte = new Date(startDate);
    if (endDate) dateFilter.createdAt.$lte = new Date(endDate);
  }

  const [jobsByStatus, disputesByReason] = await Promise.all([
    groupAndCountByField(JobPost, 'status', dateFilter),
    groupAndCountByField(Dispute, 'reason', dateFilter),
  ]);

  res.status(HTTP_STATUS.OK).send(
    ApiResponse('Detailed reports retrieved successfully.', {
      filterApplied: { startDate: startDate || 'All time', endDate: endDate || 'Present' },
      jobsByStatus,
      disputesByReason,
    })
  );
});

export const getMessagesAnalytics = AsyncHandler(async (req, res) => {
  const [totalActiveChats, totalArchivedChats] = await Promise.all([
    Chat.countDocuments({ isActive: true }),
    Chat.countDocuments({ isActive: false }),
  ]);

  res.status(HTTP_STATUS.OK).send(
    ApiResponse('Messages and chats analytics retrieved successfully.', {
      totalActiveChats,
      totalArchivedChats,
      totalChats: totalActiveChats + totalArchivedChats,
    })
  );
});

export const getDisputesAnalytics = AsyncHandler(async (req, res) => {
  const [breakdownByStatus, totalDisputes] = await Promise.all([
    groupAndCountByField(Dispute, 'status'),
    Dispute.countDocuments({}),
  ]);

  res.status(HTTP_STATUS.OK).send(
    ApiResponse('Disputes analytics retrieved successfully.', {
      totalDisputes,
      breakdownByStatus,
    })
  );
});

export const getSkillsDistribution = AsyncHandler(async (req, res) => {
  const skillsStats = await JobPost.aggregate([
    { $unwind: '$skillsRequired' },
    { $group: { _id: '$skillsRequired', demandCount: { $sum: 1 } } },
    { $sort: { demandCount: -1 } },
    { $limit: 15 },
  ]);

  res.status(HTTP_STATUS.OK).send(
    ApiResponse('Skills distribution analytics retrieved successfully.', {
      topSkillsInDemand: skillsStats,
    })
  );
});

export const getRecentOrders = AsyncHandler(async (req, res) => {
  const recentOrders = await fetchRecentRecords(Order, [
    { path: 'client', select: 'name email avatar' },
    { path: 'provider', select: 'name email avatar' },
  ]);

  res.status(HTTP_STATUS.OK).send(
    ApiResponse('Recent orders retrieved successfully.', { recentOrders })
  );
});

export const getRecentReviews = AsyncHandler(async (req, res) => {
  const recentReviews = await fetchRecentRecords(Review, [
    { path: 'reviewer', select: 'name avatar role' },
    { path: 'reviewee', select: 'name avatar role' },
  ]);

  res.status(HTTP_STATUS.OK).send(
    ApiResponse('Recent reviews retrieved successfully.', { recentReviews })
  );
});