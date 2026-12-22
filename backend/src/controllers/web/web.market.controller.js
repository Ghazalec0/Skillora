import AsyncHandler from 'express-async-handler';
import { nameOf, searchOr } from '../../utils/i18n.util.js';
import { HTTP_STATUS } from '../../config/constants.js';
import { Service, Order, JobPost, Proposal, Review, Chat, Message } from '../../models/index.model.js';
import { commissionOf, detectLang, processMedia, recalcTrust } from '../../utils/marketplace.util.js';
import { feJob, feOrder, feProposal, feService } from '../../utils/webSerializer.util.js';
import {
  USER_FIELDS, assertId, escapeRegex, fail, isAdmin, isClientRole, requireApprovedTalent, ratedRefs, sameId,
} from './web.shared.js';
import * as engine from './web.orderEngine.js';

// The website always reads "data" (even when it is an empty list), so it is never omitted here
const ok = (res, data = null, message = 'OK', status = HTTP_STATUS.OK) => res.status(status).send({ success: true, message, data });

// ====================== Services (a talent's posts) ======================

export const listServices = AsyncHandler(async (req, res) => {
  const { q, category, maxPrice, minTrust } = req.query;
  const filter = { isActive: { $ne: false } };
  if (!isAdmin(req)) filter.hiddenByBan = { $ne: true };
  if (category) filter.categories = String(category);
  if (maxPrice) filter.price = { $lte: Number(maxPrice) };
  if (q) filter.$or = searchOr(q, escapeRegex);

  let services = await Service.find(filter).populate('owner', USER_FIELDS).sort({ createdAt: -1 }).limit(200).lean().exec();
  if (minTrust) services = services.filter((s) => (s.owner?.trustScore ?? 50) >= Number(minTrust));

  ok(res, services.map((s) => feService(s, { showHidden: isAdmin(req) })));
});

export const getService = AsyncHandler(async (req, res) => {
  assertId(req.params.id);
  const service = await Service.findById(req.params.id).populate('owner', USER_FIELDS).lean().exec();
  if (!service || (service.hiddenByBan && !isAdmin(req))) throw fail('errPerm', HTTP_STATUS.NOT_FOUND);
  ok(res, feService(service, { showHidden: isAdmin(req) }));
});

export const createService = AsyncHandler(async (req, res) => {
  await requireApprovedTalent(req);
  const { cat, en, price, desc = '', media = [] } = req.body;

  const stored = await processMedia(media, { folder: 'skillora_services' });
  const service = await Service.create({
    owner: req.user._id,
    title: en,
    description: desc,
    categories: [cat],
    price,
    lang: detectLang(en),
    media: stored,
  });

  await service.populate('owner', USER_FIELDS);
  ok(res, feService(service.toObject()), 'Service created successfully', HTTP_STATUS.CREATED);
});

const ownServiceOrAdmin = async (req) => {
  assertId(req.params.id);
  const service = await Service.findById(req.params.id).exec();
  if (!service) throw fail('errPerm', HTTP_STATUS.NOT_FOUND);
  if (!isAdmin(req) && !sameId(service.owner, req.user._id)) throw fail('errPerm');
  return service;
};

export const updateService = AsyncHandler(async (req, res) => {
  const service = await ownServiceOrAdmin(req);
  const { cat, en, price, desc, media } = req.body;

  service.title = en;
  service.categories = [cat];
  service.price = price;
  service.lang = detectLang(en);
  service.edited = true;
  if (desc !== undefined) service.description = desc;
  if (media !== undefined) service.media = await processMedia(media, { folder: 'skillora_services', previous: service.media });

  await service.save();
  await service.populate('owner', USER_FIELDS);
  ok(res, feService(service.toObject()), 'Service updated successfully');
});

export const deleteService = AsyncHandler(async (req, res) => {
  const service = await ownServiceOrAdmin(req);
  // Old orders keep the service title and the talent (they are stored on the order), so deleting the post is safe
  await Service.deleteOne({ _id: service._id });
  ok(res, null, 'Service deleted successfully');
});

export const viewService = AsyncHandler(async (req, res) => {
  assertId(req.params.id);
  await Service.updateOne({ _id: req.params.id }, { $inc: { viewsCount: 1 } }, { timestamps: false });
  ok(res);
});

// ====================== Orders sent from a service post ======================

const withRated = async (req, orders) => {
  const rated = await ratedRefs(req.user?._id, orders);
  return orders.map((order) => feOrder(order, { rated: rated.has(order._id.toString()) }));
};

export const listOrders = AsyncHandler(async (req, res) => {
  const filter = { job: null };
  if (isClientRole(req)) filter.client = req.user._id;
  else if (!isAdmin(req)) filter.provider = req.user._id;

  const orders = await engine.withParties(Order.find(filter).sort({ createdAt: -1 }).limit(200)).exec();
  ok(res, await withRated(req, orders));
});

export const getOrder = AsyncHandler(async (req, res) => {
  const order = await engine.loadOrder(req.params.id, req);
  const [view] = await withRated(req, [order]);
  ok(res, view);
});

export const createOrder = AsyncHandler(async (req, res) => {
  if (!isClientRole(req)) throw fail('errPerm');
  assertId(req.body.service);

  const service = await Service.findById(req.body.service).populate('owner', 'isActive deletedAt talentStatus').exec();
  if (!service || service.hiddenByBan || !service.owner || service.owner.isActive === false || service.owner.deletedAt) {
    throw fail('errPerm', HTTP_STATUS.NOT_FOUND);
  }
  if (sameId(service.owner, req.user._id)) throw fail('errPerm');

  const fee = commissionOf(service.price);
  await Order.create({
    service: service._id,
    client: req.user._id,
    provider: service.owner._id,
    title: service.title,
    requirements: req.body.brief,
    totalPrice: service.price,
    platformFee: fee,
    providerEarnings: service.price - fee,
    status: 'pending',
    paymentStatus: 'pending_payment',
    paidAmount: 0,
  });

  ok(res, null, 'Brief sent successfully', HTTP_STATUS.CREATED);
});

const ORDER_ACTIONS = {
  accept: (order, req) => engine.acceptOrder(order, req),
  cancel: (order, req) => engine.cancelOrder(order, req),
  deliver: (order, req) => engine.deliverOrder(order, req),
  confirm: (order, req) => engine.confirmOrder(order, req),
  dispute: (order, req) => engine.disputeOrder(order, req, req.body?.reason || 'The order has a problem and needs the support team.'),
};

export const orderAction = AsyncHandler(async (req, res) => {
  const action = ORDER_ACTIONS[req.params.action];
  if (!action) throw fail('errPerm', HTTP_STATUS.NOT_FOUND);

  const order = await engine.loadOrder(req.params.id, req, { allow: ['client', 'provider'] });
  await action(order, req);
  ok(res);
});

export const reviseOrder = AsyncHandler(async (req, res) => {
  const order = await engine.loadOrder(req.params.id, req, { allow: ['client'] });
  await engine.reviseOrder(order, req, req.body.text);
  ok(res);
});

// ====================== Payments ======================

export const checkout = AsyncHandler(async (req, res) => {
  const { orderId, jobId, amount } = req.body;

  let order;
  if (jobId) {
    assertId(jobId);
    const jobOrder = await Order.findOne({ job: jobId }).select('_id').lean().exec();
    if (!jobOrder) throw fail('errPerm', HTTP_STATUS.NOT_FOUND);
    order = await engine.loadOrder(jobOrder._id, req, { allow: ['client'] });
  } else {
    order = await engine.loadOrder(orderId, req, { allow: ['client'] });
  }

  const result = await engine.startPayment(order, req, amount, { method: req.body.method, phone: req.body.phone });
  ok(res, result, result.paid ? 'Payment completed' : 'Payment started');
});

// The person is back from the provider's page: the provider is asked whether the money arrived
export const confirmPayment = AsyncHandler(async (req, res) => {
  const result = await engine.confirmPayment(req);
  ok(res, result, result.status === 'success' ? 'Payment completed' : 'Payment not completed');
});

// ====================== Chat (one thread per order / job) ======================

const threadOrder = async (req) => {
  const [kind, id] = String(req.params.key).split('-');
  if (!['order', 'job'].includes(kind)) throw fail('errPerm', HTTP_STATUS.NOT_FOUND);
  assertId(id);

  const order = kind === 'job' ? await Order.findOne({ job: id }).select('client provider').lean().exec() : await Order.findById(id).select('client provider').lean().exec();
  if (!order) return null;

  const allowed = isAdmin(req) || sameId(order.client, req.user._id) || sameId(order.provider, req.user._id);
  if (!allowed) throw fail('errPerm');
  return order;
};

const threadChat = async (order, create) => {
  let chat = await Chat.findOne({ order: order._id }).exec();
  if (!chat && create) chat = await Chat.create({ participants: [order.client, order.provider], order: order._id });
  return chat;
};

export const getThread = AsyncHandler(async (req, res) => {
  const order = await threadOrder(req);
  const chat = order && (await threadChat(order, false));
  if (!chat) return ok(res, []);

  const messages = await Message.find({ chat: chat._id, isDeletedForEveryone: { $ne: true } })
    .populate('sender', 'name role')
    .sort({ createdAt: 1 })
    .limit(500)
    .lean()
    .exec();

  ok(res, messages.map((m) => ({ f: m.sender?.role === 'provider' ? 'talent' : m.sender?.role, n: nameOf(m.sender), text: m.content, at: new Date(m.createdAt).getTime() })));
});

export const sendThreadMessage = AsyncHandler(async (req, res) => {
  const order = await threadOrder(req);
  if (!order) throw fail('errPerm', HTTP_STATUS.NOT_FOUND);

  const chat = await threadChat(order, true);
  await Message.create({ chat: chat._id, sender: req.user._id, content: req.body.text, messageType: 'text' });
  await Chat.incrementUnreadCounts(chat._id, req.user._id);
  ok(res, null, 'Message sent', HTTP_STATUS.CREATED);
});

// ====================== Jobs (a client's posts) and proposals ======================

const jobView = async (job, order = null) => feJob(job, { order, proposalsCount: job.proposalsCount });

// A client can still edit / delete the job until a proposal is accepted
const assertJobEditable = (job, req) => {
  if (!sameId(job.client, req.user._id) && !isAdmin(req)) throw fail('errJobLocked');
  if (job.status !== 'open') throw fail('errJobLocked');
};

export const listJobs = AsyncHandler(async (req, res) => {
  const { status, cat, q, mine } = req.query;
  const filter = { isActive: { $ne: false } };
  if (!isAdmin(req)) filter.hiddenByBan = { $ne: true };
  if (status) filter.status = status;
  if (cat) filter.categories = String(cat);
  if (q) filter.$or = searchOr(q, escapeRegex);

  if (mine && req.user) {
    if (isClientRole(req)) filter.client = req.user._id;
    else if (!isAdmin(req)) {
      const proposed = await Proposal.find({ provider: req.user._id, status: { $ne: 'withdrawn' } }).select('jobPost').lean().exec();
      filter.$and = [{ $or: [{ _id: { $in: proposed.map((p) => p.jobPost) } }, { acceptedProvider: req.user._id }] }];
    }
  }

  const jobs = await JobPost.find(filter).populate('client', USER_FIELDS).sort({ createdAt: -1 }).limit(200).lean().exec();
  ok(res, await Promise.all(jobs.map((job) => jobView(job))));
});

export const getJob = AsyncHandler(async (req, res) => {
  assertId(req.params.id);
  const job = await JobPost.findById(req.params.id).populate('client', USER_FIELDS).lean().exec();
  if (!job || (job.hiddenByBan && !isAdmin(req))) throw fail('errPerm', HTTP_STATUS.NOT_FOUND);

  const order = job.order ? await engine.withParties(Order.findById(job.order)).exec() : null;

  let proposals = [];
  if (req.user) {
    const filter = { jobPost: job._id, status: { $ne: 'withdrawn' } };
    if (!isAdmin(req) && !sameId(job.client, req.user._id)) filter.provider = req.user._id;
    proposals = await Proposal.find(filter).populate('provider', USER_FIELDS).sort({ bidAmount: 1 }).lean().exec();
  }

  const rated = order ? await ratedRefs(req.user?._id, [order]) : new Set();
  const view = await jobView(job, order);

  ok(res, {
    ...view,
    rated: order ? rated.has(order._id.toString()) : false,
    hiredName: nameOf(order?.provider) || '',
    proposals: proposals.map((p) => feProposal(p, { showFee: isAdmin(req) || sameId(p.provider, req.user._id) })),
  });
});

export const createJob = AsyncHandler(async (req, res) => {
  if (!isClientRole(req)) throw fail('errPerm');
  const { title, desc, cat, min, max, media = [] } = req.body;

  const stored = await processMedia(media, { folder: 'skillora_jobs' });
  await JobPost.create({
    client: req.user._id,
    title,
    description: desc,
    categories: [cat],
    skillsRequired: [cat],
    budgetType: 'fixed',
    budget: { min, max },
    jobType: 'digital',
    lang: detectLang(`${title} ${desc}`),
    media: stored,
  });

  ok(res, null, 'Job posted successfully', HTTP_STATUS.CREATED);
});

export const updateJob = AsyncHandler(async (req, res) => {
  assertId(req.params.id, 'errJobLocked');
  const job = await JobPost.findById(req.params.id).exec();
  if (!job) throw fail('errJobLocked', HTTP_STATUS.NOT_FOUND);
  assertJobEditable(job, req);

  const { title, desc, cat, min, max, media } = req.body;
  Object.assign(job, { title, description: desc, categories: [cat], skillsRequired: [cat], budget: { min, max }, edited: true, lang: detectLang(`${title} ${desc}`) });
  if (media !== undefined) job.media = await processMedia(media, { folder: 'skillora_jobs', previous: job.media });

  await job.save();
  ok(res, null, 'Job updated successfully');
});

export const deleteJob = AsyncHandler(async (req, res) => {
  assertId(req.params.id, 'errJobLocked');
  const job = await JobPost.findById(req.params.id).exec();
  if (!job) throw fail('errJobLocked', HTTP_STATUS.NOT_FOUND);
  assertJobEditable(job, req);

  await Proposal.deleteMany({ jobPost: job._id });
  await JobPost.deleteOne({ _id: job._id });
  ok(res, null, 'Job deleted successfully');
});

export const sendProposal = AsyncHandler(async (req, res) => {
  await requireApprovedTalent(req);
  assertId(req.params.id);

  const job = await JobPost.findById(req.params.id).exec();
  if (!job || job.hiddenByBan) throw fail('errPerm', HTTP_STATUS.NOT_FOUND);
  if (job.status !== 'open') throw fail('errJobClosed', HTTP_STATUS.CONFLICT);

  const { price, days, text } = req.body;
  if (!(price >= job.budget.min && price <= (job.budget.max ?? Infinity))) throw fail('errRange', HTTP_STATUS.BAD_REQUEST);

  const existing = await Proposal.findOne({ jobPost: job._id, provider: req.user._id }).exec();
  if (existing && existing.status !== 'withdrawn') throw fail('errHasProposal', HTTP_STATUS.CONFLICT);

  // A talent who withdrew can send a new proposal: the same record is reused (one proposal per talent per job)
  if (existing) {
    Object.assign(existing, { bidAmount: price, deliveryTime: { value: days, unit: 'days' }, coverLetter: text, status: 'pending' });
    await existing.save();
    await JobPost.updateOne({ _id: job._id }, { $inc: { proposalsCount: 1 } });
  } else {
    await Proposal.create({
      jobPost: job._id,
      provider: req.user._id,
      client: job.client,
      bidAmount: price,
      deliveryTime: { value: days, unit: 'days' },
      coverLetter: text,
    });
  }

  ok(res, null, 'Proposal sent successfully', HTTP_STATUS.CREATED);
});

export const withdrawProposal = AsyncHandler(async (req, res) => {
  assertId(req.params.id);
  const proposal = await Proposal.findOneAndUpdate(
    { _id: req.params.id, provider: req.user._id, status: 'pending' },
    { status: 'withdrawn' },
    { new: true }
  ).exec();
  if (!proposal) throw fail('errPerm');
  await JobPost.updateOne({ _id: proposal.jobPost, proposalsCount: { $gt: 0 } }, { $inc: { proposalsCount: -1 } });
  ok(res);
});

export const myProposals = AsyncHandler(async (req, res) => {
  const proposals = await Proposal.find({ provider: req.user._id, status: { $ne: 'withdrawn' } })
    .populate('provider', USER_FIELDS)
    .populate({ path: 'jobPost', populate: { path: 'client', select: USER_FIELDS } })
    .sort({ createdAt: -1 })
    .lean()
    .exec();

  ok(res, proposals.map((p) => ({ ...feProposal(p, { showFee: true }), jobData: p.jobPost ? feJob(p.jobPost, { proposalsCount: p.jobPost.proposalsCount }) : undefined })));
});

// The client chooses a proposal: the other pending proposals are rejected and an order is created so the escrow can start
export const acceptProposal = AsyncHandler(async (req, res) => {
  assertId(req.params.id);
  const proposal = await Proposal.findById(req.params.id).exec();
  if (!proposal) throw fail('errPerm', HTTP_STATUS.NOT_FOUND);
  if (proposal.status !== 'pending') throw fail('errPerm');

  const job = await JobPost.findOneAndUpdate(
    { _id: proposal.jobPost, client: req.user._id, status: 'open' },
    { status: 'in_progress', acceptedProvider: proposal.provider },
    { new: true }
  ).exec();
  if (!job) {
    const existing = await JobPost.findById(proposal.jobPost).select('client').lean().exec();
    throw existing && sameId(existing.client, req.user._id) ? fail('errJobClosed', HTTP_STATUS.CONFLICT) : fail('errPerm');
  }

  const fee = commissionOf(proposal.bidAmount);
  const order = await Order.create({
    job: job._id,
    proposal: proposal._id,
    client: req.user._id,
    provider: proposal.provider,
    title: job.title,
    requirements: job.description,
    totalPrice: proposal.bidAmount,
    platformFee: fee,
    providerEarnings: proposal.bidAmount - fee,
    status: 'accepted',
    paymentStatus: 'pending_payment',
    paidAmount: 0,
  });

  await JobPost.updateOne({ _id: job._id }, { order: order._id });
  await Proposal.updateMany({ jobPost: job._id, _id: { $ne: proposal._id }, status: 'pending' }, { status: 'rejected' });
  proposal.status = 'accepted';
  await proposal.save();

  ok(res);
});

// ---- the work on a job (all of it lives on the order created above) ----

const jobOrder = async (req, allow) => {
  assertId(req.params.id);
  const found = await Order.findOne({ job: req.params.id }).select('_id').lean().exec();
  if (!found) throw fail('errPerm', HTTP_STATUS.NOT_FOUND);
  return engine.loadOrder(found._id, req, { allow });
};

export const deliverJob = AsyncHandler(async (req, res) => {
  await engine.deliverOrder(await jobOrder(req, ['provider']), req);
  ok(res);
});

export const reviseJob = AsyncHandler(async (req, res) => {
  await engine.reviseOrder(await jobOrder(req, ['client']), req, req.body.text);
  ok(res);
});

export const confirmJob = AsyncHandler(async (req, res) => {
  await engine.confirmOrder(await jobOrder(req, ['client']), req);
  ok(res);
});

export const disputeJob = AsyncHandler(async (req, res) => {
  await engine.disputeOrder(await jobOrder(req, ['client', 'provider']), req, req.body.reason);
  ok(res);
});

export const resolveJobDispute = AsyncHandler(async (req, res) => {
  const order = await jobOrder(req, ['admin']);
  await engine.resolveDispute(order, req.body.decision);
  ok(res);
});

// Admin decision on a service order dispute (the order id itself, not a job)
export const resolveOrderDispute = AsyncHandler(async (req, res) => {
  assertId(req.params.id);
  const order = await Order.findById(req.params.id).exec();
  if (!order) throw fail('errPerm', HTTP_STATUS.NOT_FOUND);
  await engine.resolveDispute(order, req.body.decision);
  ok(res);
});

// ====================== Ratings ======================

export const rate = AsyncHandler(async (req, res) => {
  const { ref, rating, text = '' } = req.body;
  const [kind, id] = ref.split(':');

  const order = kind === 'job' ? await Order.findOne({ job: id }).exec() : await Order.findOne({ _id: id, job: null }).exec();
  if (!order || order.status !== 'completed') throw fail('errPerm');

  const isClient = sameId(order.client, req.user._id);
  const isProvider = sameId(order.provider, req.user._id);
  if (!isClient && !isProvider) throw fail('errPerm');

  if (await Review.exists({ order: order._id, reviewer: req.user._id })) throw fail('errRated', HTTP_STATUS.CONFLICT);

  const review = await Review.create({
    order: order._id,
    service: order.service,
    reviewer: req.user._id,
    reviewee: isClient ? order.provider : order.client,
    rating,
    comment: text,
  });

  await recalcTrust(review.reviewee);
  ok(res, null, 'Review saved', HTTP_STATUS.CREATED);
});

