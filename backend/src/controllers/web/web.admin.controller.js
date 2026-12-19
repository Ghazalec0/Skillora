import AsyncHandler from 'express-async-handler';
import { HTTP_STATUS } from '../../config/constants.js';
import { User, Order, Service, Proposal, Ticket, TalentApplication } from '../../models/index.model.js';
import { revokeSessions, setUserContentHidden } from '../../utils/account.util.js';
import { commissionOf } from '../../utils/marketplace.util.js';
import { feOrder, feOrderStatus } from '../../utils/webSerializer.util.js';
import { fail, findUserByEmail, sameId, send } from './web.shared.js';
import { withParties } from './web.orderEngine.js';

const DAY = 24 * 60 * 60 * 1000;

// ====================== Talents with their numbers ======================

const countBy = (rows) => new Map(rows.map((row) => [row._id.toString(), row]));

export const adminTalents = AsyncHandler(async (_req, res) => {
  const talents = await User.find({ role: 'provider', deletedAt: null })
    .select('name email trustScore averageRating reviewsCount isActive blockedAt blockedUntil blockReason')
    .limit(1000)
    .exec();

  const [services, orders, proposals] = await Promise.all([
    Service.aggregate([{ $group: { _id: '$owner', n: { $sum: 1 } } }]),
    Order.aggregate([
      {
        $group: {
          _id: '$provider',
          orders: { $sum: 1 },
          completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
          earned: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, '$totalPrice', 0] } },
        },
      },
    ]),
    Proposal.aggregate([{ $group: { _id: '$provider', n: { $sum: 1 } } }]),
  ]);

  const servicesBy = countBy(services);
  const ordersBy = countBy(orders);
  const proposalsBy = countBy(proposals);

  const rows = talents.map((talent) => {
    const id = talent._id.toString();
    const o = ordersBy.get(id);
    return {
      email: talent.email,
      name: talent.name,
      services: servicesBy.get(id)?.n || 0,
      orders: o?.orders || 0,
      completed: o?.completed || 0,
      proposals: proposalsBy.get(id)?.n || 0,
      rating: talent.averageRating || 0,
      reviews: talent.reviewsCount || 0,
      earned: o?.earned || 0,
      trust: talent.trustScore ?? 50,
      ban: talent.banInfo(),
    };
  });

  rows.sort((a, b) => (b.ban ? 1 : 0) - (a.ban ? 1 : 0) || b.orders - a.orders);
  send(res, rows);
});

// ====================== Ban / unban (days: 0 = permanent) ======================

const bannableUser = async (req) => {
  const user = await findUserByEmail(req.params.email, '+password');
  if (!user || user.role === 'admin' || user.deletedAt || sameId(user, req.user._id)) throw fail('errPerm');
  return user;
};

export const banUser = AsyncHandler(async (req, res) => {
  const user = await bannableUser(req);
  const { reason, days } = req.body;

  user.block({ adminId: req.user._id, reason, days });
  await user.save({ validateBeforeSave: false });

  await revokeSessions(user._id);
  await setUserContentHidden(user._id, true);
  send(res, null, 'User banned');
});

export const unbanUser = AsyncHandler(async (req, res) => {
  const user = await bannableUser(req);
  if (user.isActive) throw fail('errPerm', HTTP_STATUS.CONFLICT);

  user.unblock();
  await user.save({ validateBeforeSave: false });
  await setUserContentHidden(user._id, false);
  send(res, null, 'User unbanned');
});

// ====================== Every order (service orders and job orders) ======================

export const allOrders = AsyncHandler(async (req, res) => {
  const orders = await withParties(Order.find().sort({ createdAt: -1 }).limit(500)).exec();
  send(
    res,
    orders.map((order) => ({
      ...feOrder(order),
      live: !!order.service,
      clientEmail: order.client?.email || null,
      talentEmail: order.provider?.email || null,
      kind: order.job ? 'job' : 'order',
    }))
  );
});

// ====================== Dashboard numbers ======================

const monthName = (date) => `${date.toLocaleString('en-GB', { month: 'short' })} ${String(date.getFullYear()).slice(2)}`;

export const stats = AsyncHandler(async (req, res) => {
  const range = ['today', 'week', 'month', 'year', 'all'].includes(req.query.range) ? req.query.range : 'month';
  const now = Date.now();
  const day0 = new Date().setHours(0, 0, 0, 0);
  const days = { today: 1, week: 7, month: 30, year: 365, all: 1e5 }[range];
  const from = range === 'today' ? day0 : now - days * DAY;
  const span = now - from;

  // The chart always looks back a fixed number of buckets, so load enough orders for both
  const hourly = range === 'today';
  const daily = range === 'week' || range === 'month';
  const buckets = hourly ? 24 : daily ? days : 12;
  const unit = hourly ? 36e5 : daily ? DAY : 30 * DAY;
  const base = hourly ? day0 : daily ? from : now - 12 * unit;
  const since = new Date(Math.min(from - span, base));

  const [all, banned, pendingApps, openTickets] = await Promise.all([
    Order.find({ createdAt: { $gte: since } }).select('createdAt status paymentStatus disputedFrom totalPrice').limit(50000).lean().exec(),
    User.countDocuments({ isActive: false, deletedAt: null, blockedAt: { $ne: null } }),
    TalentApplication.countDocuments({ status: 'pending' }),
    Ticket.countDocuments({ status: { $ne: 'closed' } }),
  ]);

  const at = (order) => new Date(order.createdAt).getTime();
  const inRange = all.filter((order) => at(order) >= from);
  const previous = all.filter((order) => at(order) < from && at(order) >= from - span);

  const by = {};
  inRange.forEach((order) => {
    const status = feOrderStatus(order);
    by[status] = (by[status] || 0) + 1;
  });

  const series = Array(buckets).fill(0);
  all.forEach((order) => {
    const i = Math.floor((at(order) - base) / unit);
    if (i >= 0 && i < buckets) series[i]++;
  });

  const labels = series.map((_, i) => {
    const date = new Date(base + i * unit);
    return hourly ? `${String(i).padStart(2, '0')}:00` : daily ? `${date.getDate()}/${date.getMonth() + 1}` : monthName(date);
  });

  const revenue = inRange.filter((order) => order.status === 'completed').reduce((sum, order) => sum + commissionOf(order.totalPrice), 0);

  send(res, { total: inRange.length, prev: previous.length, by, series, labels, revenue, banned, pendingApps, openTickets });
});
