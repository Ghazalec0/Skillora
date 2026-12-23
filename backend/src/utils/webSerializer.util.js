import { commissionOf, hueOf } from './marketplace.util.js';
import { tr, nameOf, placeOf } from './i18n.util.js';

// Shapes the database documents the way the Skillora website expects them.
// The website identifies people by e-mail and calls providers "talent", so that mapping lives here and only here.

const ms = (date) => (date ? new Date(date).getTime() : undefined);
const idOf = (value) => (value?._id || value)?.toString();

export const feRole = (role) => (role === 'provider' ? 'talent' : role);
export const dbRole = (role) => (role === 'talent' ? 'provider' : role);

export const feUser = (user) =>
  user && {
    id: idOf(user),
    name: nameOf(user),
    email: user.email,
    role: feRole(user.role),
    bio: tr(user, 'bio') || '',
    city: placeOf(user.city) || '',
    area: placeOf(user.area) || '',
    workType: user.workType,
    avatar: user.avatar,
    tstatus: user.role === 'provider' ? user.talentStatus || 'none' : undefined,
  };

export const feRate = (user) => ({ count: user?.reviewsCount || 0, avg: user?.averageRating || 0 });

export const feMedia = (media = []) =>
  media.map((item) => ({ kind: item.kind, name: item.name, url: item.url }));

// A talent's service post
export const feService = (service, { showHidden = false } = {}) => {
  const owner = service.owner || {};
  return {
    id: idOf(service),
    cat: service.categories?.[0],
    en: tr(service, 'title', 'en'),
    ar: tr(service, 'title', 'ar'),
    price: service.price,
    n: nameOf(owner, 'en'),
    na: nameOf(owner, 'ar'),
    by: owner.email,
    av: owner.avatar || '',
    trust: owner.trustScore ?? 50,
    rt: owner.averageRating || service.averageRating || 0,
    hue: hueOf(idOf(service)),
    jobs: service.ordersCount || 0,
    views: service.viewsCount || 0,
    desc: tr(service, 'description') || '',
    media: feMedia(service.media),
    at: ms(service.createdAt),
    lang: service.lang,
    edited: !!service.edited,
    rate: feRate(owner),
    ...(showHidden ? { hiddenByBan: !!service.hiddenByBan } : {}),
  };
};

// The same service, as the post shown in the timeline
export const feOffer = (service, options) => {
  const s = feService(service, options);
  // The timeline shows the post as its author wrote it (title and text in the original language); "View translation" translates it
  return { ...s, kind: 'offer', title: service.title, text: service.description || '', name: s.n };
};

// ---------- Orders ----------

// Website status of an order (the website has more steps than the database)
export const feOrderStatus = (order) => {
  const status = order.status === 'disputed' ? order.disputedFrom || 'delivered' : order.status;
  if (status === 'cancelled') return order.paymentStatus === 'refunded' ? 'refunded' : 'cancelled';
  if (status === 'pending') return 'brief_sent';
  if (status === 'accepted') return 'awaiting_payment';
  if (status === 'in_progress') return 'in_escrow';
  return status;
};

export const feRevision = (order) =>
  order.revision?.n ? { text: order.revision.text, at: ms(order.revision.at), n: order.revision.n } : undefined;

export const feOrder = (order, { rated = false } = {}) => {
  const service = order.service && order.service.title ? feService(order.service) : null;
  const provider = order.provider || {};
  const client = order.client || {};

  return {
    id: idOf(order),
    sid: idOf(order.service),
    status: feOrderStatus(order),
    price: order.totalPrice,
    paid: order.paidAmount || 0,
    brief: tr(order, 'requirements'),
    client: client.email,
    cn: nameOf(client),
    at: ms(order.createdAt),
    hrs: order.status === 'delivered' && order.autoReleaseAt ? Math.max(1, Math.ceil((order.autoReleaseAt - Date.now()) / 36e5)) : undefined,
    revision: feRevision(order),
    dsp: order.status === 'disputed' || undefined,
    dispute: order.status === 'disputed' ? { by: order.disputeBy === 'provider' ? 'talent' : 'client', reason: order.disputeText, hold: ms(order.disputeHoldUntil) } : undefined,
    rated,
    // A deleted post still has a title and a talent, so old orders keep a service to show
    service: service || {
      id: idOf(order.service),
      en: tr(order, 'title', 'en'),
      ar: tr(order, 'title', 'ar'),
      n: nameOf(provider, 'en'),
      na: nameOf(provider, 'ar'),
      by: provider.email,
      price: order.totalPrice,
    },
  };
};

// ---------- Jobs ----------

export const feJobStatus = (job, order) => {
  if (!order) return job.status;
  if (order.status === 'disputed') return 'disputed';
  if (order.status === 'completed') return 'completed';
  if (order.status === 'cancelled') return 'cancelled';
  return 'in_progress';
};

export const feEscrow = (order) => {
  if (!order) return 'none';
  if (order.disputeDecision === 'split') return 'split';
  if (order.paymentStatus === 'fully_released') return 'released';
  if (order.paymentStatus === 'refunded') return 'refunded';
  return order.paidAmount > 0 ? 'held' : 'none';
};

export const feProposal = (proposal, { showFee = false } = {}) => {
  const provider = proposal.provider || {};
  const fee = commissionOf(proposal.bidAmount);
  return {
    id: idOf(proposal),
    job: idOf(proposal.jobPost),
    by: provider.email,
    bn: nameOf(provider),
    price: proposal.bidAmount,
    days: proposal.deliveryTime?.value,
    text: tr(proposal, 'coverLetter'),
    status: proposal.status,
    at: ms(proposal.createdAt),
    ...(showFee ? { fee, net: proposal.bidAmount - fee } : {}),
  };
};

export const feJob = (job, { order = null, proposalsCount = 0, original = false } = {}) => {
  const client = job.client || {};
  const status = feJobStatus(job, order);
  return {
    id: idOf(job),
    title: original ? job.title : tr(job, 'title'),
    desc: original ? job.description : tr(job, 'description'),
    cat: job.categories?.[0],
    min: job.budget?.min,
    max: job.budget?.max,
    status,
    client: client.email,
    cn: nameOf(client),
    cav: client.avatar || '',
    at: ms(job.createdAt),
    media: feMedia(job.media),
    edited: !!job.edited,
    n: proposalsCount,
    ...(order
      ? {
          price: order.totalPrice,
          paid: order.paidAmount || 0,
          escrow: feEscrow(order),
          delivered: order.status === 'delivered' || (order.status === 'disputed' && order.disputedFrom === 'delivered'),
          revision: feRevision(order),
          acceptedBy: order.provider?.email,
          ...(order.status === 'disputed'
            ? {
                dispute: {
                  at: ms(order.updatedAt),
                  hold: ms(order.disputeHoldUntil),
                  by: order.disputeBy === 'provider' ? 'talent' : 'client',
                  reason: order.disputeText,
                },
              }
            : {}),
        }
      : {}),
  };
};

// The timeline card of a client's need
export const feNeed = (jobView, rate) => ({
  kind: 'need',
  id: jobView.id,
  at: jobView.at,
  title: jobView.title,
  text: jobView.desc,
  cat: jobView.cat,
  media: jobView.media,
  name: jobView.cn,
  av: jobView.cav || '',
  by: jobView.client,
  min: jobView.min,
  max: jobView.max,
  status: jobView.status,
  n: jobView.n,
  edited: jobView.edited,
  rate,
});

// ---------- Tickets ----------

export const feTicket = (ticket) => {
  const owner = ticket.user || {};
  const ref = ticket.job ? `job:${idOf(ticket.job)}` : ticket.order ? `order:${idOf(ticket.order)}` : null;
  return {
    id: idOf(ticket),
    type: ticket.type,
    subject: ticket.subject,
    status: ticket.status,
    by: owner.email,
    av: owner.avatar || '',
    bn: nameOf(owner),
    ref,
    participants: (ticket.participants || []).map((p) => p.email || idOf(p)),
    dispute: ticket.order && ticket.order.status ? { status: ticket.order.status, hold: ms(ticket.order.disputeHoldUntil), paid: ticket.order.paidAmount || 0, price: ticket.order.totalPrice } : undefined,
    at: ms(ticket.createdAt),
    upd: ms(ticket.updatedAt),
    msgs: (ticket.messages || []).map((m) => ({
      f: feRole(m.senderRole),
      n: nameOf(m.sender),
      text: m.message,
      at: ms(m.createdAt),
    })),
  };
};

export const feApplication = (application) => ({
  id: idOf(application),
  name: application.fullName,
  phone: application.phone,
  email: application.user?.email,
  job: application.job,
  other: application.otherJob || '',
  bio: application.bio,
  selfie: application.selfie?.name || '',
  extra: (application.extraFiles || []).map((file) => file.name),
  status: application.status,
  reason: application.reason,
  at: ms(application.createdAt),
});

export const feReview = (review) => ({
  id: idOf(review),
  about: review.reviewee?.email,
  by: review.reviewer?.email,
  bn: nameOf(review.reviewer),
  ref: review.ref,
  rating: review.rating,
  text: tr(review, 'comment'),
  at: ms(review.createdAt),
});

