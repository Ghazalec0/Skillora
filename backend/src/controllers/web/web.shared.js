import mongoose from 'mongoose';
import { HTTP_STATUS } from '../../config/constants.js';
import { User, Review } from '../../models/index.model.js';
import { AppError } from '../../utils/index.util.js';

// What the website needs to know about a person who appears next to a post, an order or a ticket
export const USER_FIELDS = 'name i18n email avatar role bio city area workType talentStatus trustScore averageRating reviewsCount isActive blockedAt blockedUntil blockReason';

export const isAdmin = (req) => req.user?.role === 'admin';
export const isTalent = (req) => req.user?.role === 'provider';
export const isClientRole = (req) => req.user?.role === 'client';

export const fail = (key, status = HTTP_STATUS.FORBIDDEN) => new AppError(key, status);

export const escapeRegex = (text) => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// A malformed id is the same as "not found / not allowed" for the website
export const assertId = (id, key = 'errPerm') => {
  if (!mongoose.isValidObjectId(id)) throw fail(key, HTTP_STATUS.NOT_FOUND);
  return id;
};

export const sameId = (a, b) => !!a && !!b && (a._id || a).toString() === (b._id || b).toString();

export const findUserByEmail = (email, select = USER_FIELDS) =>
  User.findOne({ email: String(email).toLowerCase().trim(), deletedAt: null }).select(select).exec();

// Only a talent approved by an admin may offer work (services and proposals)
export const requireApprovedTalent = async (req) => {
  if (!isTalent(req)) throw fail('errPerm');
  const me = await User.findById(req.user._id).select('talentStatus').lean().exec();
  if (me?.talentStatus !== 'approved') throw fail('errNotApproved');
  return me;
};

// "job:ID" / "order:ID" -> which orders the signed in user already rated
export const ratedRefs = async (userId, orders) => {
  if (!userId || !orders.length) return new Set();
  const reviews = await Review.find({ reviewer: userId, order: { $in: orders.map((o) => o._id) } })
    .select('order')
    .lean()
    .exec();
  return new Set(reviews.map((r) => r.order.toString()));
};

export const orderRef = (order) => (order.job ? `job:${(order.job._id || order.job).toString()}` : `order:${order._id}`);

// Same envelope for every website endpoint
export const send = (res, data = null, message = 'OK', status = HTTP_STATUS.OK) => res.status(status).send({ success: true, message, data });
