import AsyncHandler from 'express-async-handler';
import { HTTP_STATUS } from '../../config/constants.js';
import { User, Order, Service, Proposal, Ticket, TalentApplication, Category } from '../../models/index.model.js';
import { revokeSessions, setUserContentHidden } from '../../utils/account.util.js';
import { commissionOf, recalcTrust } from '../../utils/marketplace.util.js';
import { feOrder, feOrderStatus } from '../../utils/webSerializer.util.js';
import { escapeRegex, fail, findUserByEmail, sameId, send } from './web.shared.js';
import { deliverEmail } from '../../queue/email.queue.js';
import { nameOf } from '../../utils/i18n.util.js';
import { feRole } from '../../utils/webSerializer.util.js';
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


// ====================== All users: list, role, e-mail, delete ======================

const ROLE_OF = { admin: 'admin', talent: 'provider', client: 'client' };

export const adminUsers = AsyncHandler(async (req, res) => {
  const filter = { deletedAt: null };
  if (ROLE_OF[req.query.role]) filter.role = ROLE_OF[req.query.role];
  const q = String(req.query.q || '').trim().slice(0, 60);
  if (q) {
    const rx = new RegExp(escapeRegex(q), 'i');
    filter.$or = [{ name: rx }, { email: rx }, { 'i18n.ar.name': rx }, { 'i18n.en.name': rx }];
  }

  const users = await User.find(filter)
    .select('name i18n email role talentStatus createdAt isActive blockedAt blockedUntil blockReason deletedAt city avatar')
    .sort({ createdAt: -1 })
    .limit(500)
    .exec();

  const ids = users.map((user) => user._id);
  const [services, asClient, asTalent] = await Promise.all([
    Service.aggregate([{ $match: { owner: { $in: ids } } }, { $group: { _id: '$owner', n: { $sum: 1 } } }]),
    Order.aggregate([{ $match: { client: { $in: ids } } }, { $group: { _id: '$client', n: { $sum: 1 } } }]),
    Order.aggregate([{ $match: { provider: { $in: ids } } }, { $group: { _id: '$provider', n: { $sum: 1 } } }]),
  ]);
  const servicesBy = countBy(services), clientBy = countBy(asClient), talentBy = countBy(asTalent);

  send(
    res,
    users.map((user) => {
      const id = user._id.toString();
      return {
        email: user.email,
        name: nameOf(user, 'en'),
        na: nameOf(user, 'ar'),
        role: feRole(user.role),
        tstatus: user.role === 'provider' ? user.talentStatus || 'none' : undefined,
        joined: user.createdAt,
        city: user.city || '',
        avatar: user.avatar,
        services: servicesBy.get(id)?.n || 0,
        orders: (clientBy.get(id)?.n || 0) + (talentBy.get(id)?.n || 0),
        ban: user.banInfo(),
        me: sameId(user, req.user._id),
      };
    })
  );
});

// Admin / talent / client. An admin cannot change their own role, and the last admin cannot be removed.
export const setUserRole = AsyncHandler(async (req, res) => {
  const role = ROLE_OF[req.body.role];
  const user = await User.findOne({ email: String(req.params.email).toLowerCase().trim(), deletedAt: null }).exec();
  if (!user || !role) throw fail('errPerm', HTTP_STATUS.NOT_FOUND);
  if (sameId(user, req.user._id)) throw fail('errPerm');
  if (user.role === role) return send(res, { role: feRole(role) });
  if (user.role === 'admin' && (await User.countDocuments({ role: 'admin', deletedAt: null, isActive: true })) < 2) throw fail('errLastAdmin', HTTP_STATUS.CONFLICT);

  user.role = role;
  if (role === 'provider') {
    user.talentStatus = 'approved'; // made a talent by an admin: no application is needed
    user.workType = user.workType || 'digital';
  }
  await user.save({ validateBeforeSave: false });

  await revokeSessions(user._id); // the person logs in again and gets the new role
  if (role === 'provider') await recalcTrust(user._id);
  send(res, { role: feRole(role) }, 'Role changed');
});

const escapeHtml = (text) => String(text).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const emailUser = AsyncHandler(async (req, res) => {
  const user = await findUserByEmail(req.params.email, 'email name');
  if (!user) throw fail('errPerm', HTTP_STATUS.NOT_FOUND);
  const { subject, message } = req.body;
  const html = `<div style="font-family:Arial,sans-serif;line-height:1.7;max-width:560px;margin:auto"><p>${escapeHtml(message).replace(/\n/g, '<br>')}</p><hr style="border:none;border-top:1px solid #ddd"><p style="color:#777;font-size:12px">Skillora</p></div>`;
  await deliverEmail({ to: user.email, subject, html });
  send(res, null, 'Email sent');
});

// The account is removed from the website: it cannot log in, its posts are hidden and its sessions end.
// The orders and payments of the person stay (the money history must not disappear), and the e-mail address is freed, so it can sign up again.
export const deleteUser = AsyncHandler(async (req, res) => {
  const user = await bannableUser(req);
  user.softDelete({ adminId: req.user._id });
  user.email = `deleted-${user._id}@deleted.skillora.invalid`;
  user.googleId = undefined;
  user.faceId = undefined;
  await user.save({ validateBeforeSave: false });

  await revokeSessions(user._id);
  await setUserContentHidden(user._id, true);
  send(res, null, 'User deleted');
});

// ====================== Every order (service orders and job orders) ======================

export const allOrders = AsyncHandler(async (req, res) => {
  const orders = await withParties(Order.find().sort({ createdAt: -1 }).limit(500)).exec();
  send(
    res,
    orders.map((order) => ({
      ...feOrder(order),
      ...(order.status === 'disputed' ? { status: 'disputed' } : {}),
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


// ====================== Categories (admin adds, everyone reads) ======================
const DEFAULT_CATS = [
  ["design", "Graphic design", "\u062a\u0635\u0645\u064a\u0645 \u062c\u0631\u0627\u0641\u064a\u0643"], ["dev", "Programming", "\u0628\u0631\u0645\u062c\u0629"],
  ["wood", "Carpentry", "\u0646\u062c\u0627\u0631\u0629"], ["plumb", "Plumbing", "\u0633\u0628\u0627\u0643\u0629"],
  ["photo", "Photography", "\u062a\u0635\u0648\u064a\u0631"], ["law", "Legal", "\u0645\u062d\u0627\u0645\u0627\u0629"],
  ["fit", "Personal training", "\u062a\u062f\u0631\u064a\u0628 \u0634\u062e\u0635\u064a"], ["event", "Event planning", "\u062a\u0646\u0638\u064a\u0645 \u0641\u0639\u0627\u0644\u064a\u0627\u062a"],
  ["cake", "Cake maker", "\u0635\u0646\u0627\u0639\u0629 \u0627\u0644\u0643\u064a\u0643 \u0648\u0627\u0644\u062d\u0644\u0648\u064a\u0627\u062a"],
  ["social", "Social marketing", "\u062a\u0633\u0648\u064a\u0642 \u0633\u0648\u0634\u064a\u0627\u0644 \u0645\u064a\u062f\u064a\u0627"],
];
const catOut = (c) => ({ key: c.key, en: c.en, ar: c.ar, icon: c.icon || "" });
export const listCategories = AsyncHandler(async (_req, res) => {
  for (let i = 0; i < DEFAULT_CATS.length; i++) {
    const [key, en, ar] = DEFAULT_CATS[i];
    await Category.updateOne({ key }, { $setOnInsert: { key, en, ar, sort: i } }, { upsert: true });
  }
  const list = await Category.find({}).sort({ sort: 1, createdAt: 1 }).lean().exec();
  return send(res, list.map(catOut));
});
export const createCategory = AsyncHandler(async (req, res) => {
  const { key, en, ar, icon } = req.body;
  if (await Category.exists({ key })) throw fail("errCatExists", HTTP_STATUS.CONFLICT || 409);
  const c = await Category.create({ key, en, ar, icon: icon || "", sort: 50 });
  return send(res, catOut(c), "OK", HTTP_STATUS.CREATED || 201);
});
export const deleteCategory = AsyncHandler(async (req, res) => {
  await Category.deleteOne({ key: String(req.params.key).toLowerCase() });
  return send(res, null);
});

