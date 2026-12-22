import { tr, nameOf } from '../../utils/i18n.util.js';
import AsyncHandler from 'express-async-handler';
import { HTTP_STATUS } from '../../config/constants.js';
import { User, Order, Review, Ticket, TalentApplication } from '../../models/index.model.js';
import { notificationQueue } from '../../queue/index.queue.js';
import { processAvatar, processPrivateFile, recalcTrust } from '../../utils/marketplace.util.js';
import { feApplication, feRate, feReview, feTicket, feUser } from '../../utils/webSerializer.util.js';
import { USER_FIELDS, assertId, fail, findUserByEmail, isAdmin, orderRef, sameId, send } from './web.shared.js';
import { buildFeed } from './web.feed.js';

// ====================== Me ======================

export const me = AsyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select(USER_FIELDS).exec();
  if (!user) throw fail('errPerm', HTTP_STATUS.UNAUTHORIZED);
  send(res, feUser(user));
});

export const saveProfile = AsyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).exec();
  if (!user) throw fail('errPerm', HTTP_STATUS.UNAUTHORIZED);

  const { name, bio, city, area, workType, avatar } = req.body;
  // A person who edits the name or the bio now owns the text: the stored translation of the old text must not hide it
  if (name !== undefined) { user.name = name; if (user.i18n) user.i18n = undefined; }
  if (bio !== undefined) { user.bio = bio; if (user.i18n) user.i18n = undefined; }
  if (city !== undefined) user.city = city;
  if (area !== undefined) user.area = area;
  if (workType !== undefined && user.role === 'provider') user.workType = workType;
  if (avatar !== undefined) user.avatar = avatar ? await processAvatar(avatar, user.avatar) : undefined;

  await user.save({ validateBeforeSave: false });
  send(res, feUser(user), 'Profile saved');
});

// ====================== Public profile ======================

export const profileOf = AsyncHandler(async (req, res) => {
  const user = await findUserByEmail(req.params.email);
  const self = req.user && sameId(user, req.user._id);
  if (!user || (user.isActive === false && !isAdmin(req) && !self)) throw fail('errPerm', HTTP_STATUS.NOT_FOUND);

  const posts = await buildFeed({ admin: isAdmin(req) || self, userId: user._id });

  const orders = await Order.find({ status: 'completed', $or: [{ client: user._id }, { provider: user._id }] })
    .populate('client', 'name email')
    .populate('provider', 'name email')
    .populate('service', 'title lang')
    .sort({ completedAt: -1 })
    .limit(100)
    .lean()
    .exec();

  const reviews = await Review.find({ reviewee: user._id, isActive: true })
    .populate('reviewer', 'name email')
    .populate('reviewee', 'name email')
    .populate({ path: 'order', select: 'job' })
    .sort({ createdAt: -1 })
    .limit(100)
    .lean()
    .exec();

  const reviewViews = reviews.map((r) => feReview({ ...r, ref: orderRef(r.order) }));

  const work = orders.map((order) => {
    const ref = orderRef(order);
    const isClient = sameId(order.client, user._id);
    return {
      ref,
      title: tr(order.service, 'title') || tr(order, 'title'),
      lang: order.service?.lang,
      other: nameOf(isClient ? order.provider : order.client),
      at: new Date(order.createdAt).getTime(),
      review: reviewViews.find((r) => r.ref === ref),
    };
  });

  send(res, { user: feUser(user), stats: feRate(user), posts, work, reviews: reviewViews });
});

// ====================== Talent applications ======================

export const myApplication = AsyncHandler(async (req, res) => {
  const application = await TalentApplication.findOne({ user: req.user._id }).populate('user', 'email').sort({ createdAt: -1 }).exec();
  send(res, application ? feApplication(application) : null);
});

export const submitApplication = AsyncHandler(async (req, res) => {
  if (req.user.role !== 'provider') throw fail('errPerm');
  const user = await User.findById(req.user._id).select('talentStatus').exec();
  if (user.talentStatus === 'approved') throw fail('errPerm');

  const { name, phone, job, other = '', bio, selfie, extra = [] } = req.body;
  const data = {
    fullName: name,
    phone,
    job,
    otherJob: other,
    bio,
    selfie: await processPrivateFile(selfie, 'skillora_applications'),
    extraFiles: await Promise.all(extra.map((file) => processPrivateFile(file, 'skillora_applications'))),
    status: 'pending',
  };

  // One request per person: a new one replaces the previous (rejected or still pending) request
  const application = await TalentApplication.findOneAndUpdate({ user: user._id }, { $set: data, $unset: { reason: 1, reviewedBy: 1, reviewedAt: 1 } }, { new: true, upsert: true, setDefaultsOnInsert: true, runValidators: true }).populate('user', 'email');
  await User.updateOne({ _id: user._id }, { talentStatus: 'pending' });

  send(res, feApplication(application), 'Application sent', HTTP_STATUS.CREATED);
});

export const listApplications = AsyncHandler(async (_req, res) => {
  const applications = await TalentApplication.find().populate('user', 'email').sort({ createdAt: -1 }).limit(500).exec();
  send(res, applications.map(feApplication));
});

export const reviewApplication = AsyncHandler(async (req, res) => {
  assertId(req.params.id);
  const { status, reason = '' } = req.body;

  const application = await TalentApplication.findOneAndUpdate(
    { _id: req.params.id, status: 'pending' },
    { status, reason, reviewedBy: req.user._id, reviewedAt: new Date() },
    { new: true }
  ).populate('user', 'email name');
  if (!application) throw fail('errPerm', HTTP_STATUS.NOT_FOUND);

  await User.updateOne({ _id: application.user._id }, { talentStatus: status });
  if (status === 'approved') await recalcTrust(application.user._id);

  // The talent receives the decision (and the reason) by e-mail
  await notificationQueue.add('talent-application-decision-notification', {
    recipientId: application.user._id.toString(),
    approved: status === 'approved',
    reason,
  });

  send(res, feApplication(application), 'Application reviewed');
});

// ====================== Tickets: support and conference ======================

const TICKET_POPULATE = [
  { path: 'user', select: 'name email role' },
  { path: 'participants', select: 'email name' },
  { path: 'messages.sender', select: 'name role' },
  { path: 'order', select: 'status disputeHoldUntil paidAmount totalPrice' },
];

const canSeeTicket = (ticket, req) =>
  isAdmin(req) || sameId(ticket.user, req.user._id) || (ticket.participants || []).some((p) => sameId(p, req.user._id));

export const listTickets = AsyncHandler(async (req, res) => {
  const filter = isAdmin(req) ? {} : { $or: [{ user: req.user._id }, { participants: req.user._id }] };
  const tickets = await Ticket.find(filter).populate(TICKET_POPULATE).sort({ updatedAt: -1 }).limit(200).exec();
  send(res, tickets.map(feTicket));
});

export const getTicket = AsyncHandler(async (req, res) => {
  assertId(req.params.id);
  const ticket = await Ticket.findById(req.params.id).populate(TICKET_POPULATE).exec();
  if (!ticket || !canSeeTicket(ticket, req)) throw fail('errPerm', HTTP_STATUS.NOT_FOUND);
  send(res, feTicket(ticket));
});

export const createTicket = AsyncHandler(async (req, res) => {
  const { type, subject, text, ref } = req.body;
  const admin = isAdmin(req);
  const data = { user: req.user._id, type, subject, status: admin ? 'in_progress' : 'open', participants: [req.user._id] };

  if (type === 'conference') {
    // A conference gathers the client and the talent of a job or an order (with an admin) in one chat
    const [kind, id] = (ref || '').split(':');
    if (!['job', 'order'].includes(kind)) throw fail('needOrder', HTTP_STATUS.BAD_REQUEST);
    assertId(id, 'needOrder');

    const order = kind === 'job' ? await Order.findOne({ job: id }).lean().exec() : await Order.findOne({ _id: id, job: null }).lean().exec();
    if (!order) throw fail('needOrder', HTTP_STATUS.BAD_REQUEST);
    if (!admin && !sameId(order.client, req.user._id) && !sameId(order.provider, req.user._id)) throw fail('errPerm');

    data.order = order._id;
    if (kind === 'job') data.job = id;
    data.participants = [order.client, order.provider];
  } else if (admin) {
    throw fail('errPerm');
  }

  data.messages = [{ sender: req.user._id, senderRole: admin ? 'admin' : req.user.role, message: text }];
  const ticket = await Ticket.create(data);
  await ticket.populate(TICKET_POPULATE);

  // Everyone in the conference is told, so they can join the chat
  if (type === 'conference') {
    await Promise.all(
      data.participants
        .filter((p) => !sameId(p, req.user._id))
        .map((p) => notificationQueue.add('ticket-reply-notification', { recipientId: p.toString(), ticketId: ticket._id.toString(), subject, messageSnippet: text.slice(0, 100) }))
    );
  }

  send(res, feTicket(ticket), 'Ticket created', HTTP_STATUS.CREATED);
});

export const replyTicket = AsyncHandler(async (req, res) => {
  assertId(req.params.id);
  const ticket = await Ticket.findById(req.params.id).select('user participants subject status').lean().exec();
  if (!ticket || !canSeeTicket(ticket, req)) throw fail('errPerm', HTTP_STATUS.NOT_FOUND);

  const admin = isAdmin(req);
  const updated = await Ticket.findOneAndUpdate(
    { _id: ticket._id, status: { $ne: 'closed' } },
    { $push: { messages: { sender: req.user._id, senderRole: admin ? 'admin' : req.user.role, message: req.body.text, createdAt: new Date(), updatedAt: new Date() } } },
    { new: true, runValidators: true }
  ).exec();
  if (!updated) throw fail('tClosed', HTTP_STATUS.CONFLICT);

  if (admin && updated.status === 'open') await Ticket.updateOne({ _id: ticket._id, status: 'open' }, { status: 'in_progress' });

  // Whoever did not write the message is notified
  const recipients = [ticket.user, ...(ticket.participants || [])].filter((p, i, all) => !sameId(p, req.user._id) && all.findIndex((q) => sameId(q, p)) === i);
  await Promise.all(
    recipients.map((p) => notificationQueue.add('ticket-reply-notification', { recipientId: p.toString(), ticketId: ticket._id.toString(), subject: ticket.subject, messageSnippet: req.body.text.slice(0, 100) }))
  );

  send(res, null, 'Reply sent', HTTP_STATUS.CREATED);
});

export const setTicketStatus = AsyncHandler(async (req, res) => {
  assertId(req.params.id);
  const { status } = req.body;
  const update = { status };
  if (status === 'closed') Object.assign(update, { closedBy: req.user._id, closedAt: new Date() });

  const ticket = await Ticket.findOneAndUpdate({ _id: req.params.id, status: { $ne: 'closed' } }, update, { new: true }).exec();
  if (!ticket) {
    const exists = await Ticket.exists({ _id: req.params.id });
    throw fail(exists ? 'tClosed' : 'errPerm', exists ? HTTP_STATUS.CONFLICT : HTTP_STATUS.NOT_FOUND);
  }
  send(res, null, 'Ticket updated');
});
