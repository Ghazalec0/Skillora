import { Service, JobPost } from '../../models/index.model.js';
import { feJob, feNeed, feOffer, feRate } from '../../utils/webSerializer.util.js';
import { USER_FIELDS } from './web.shared.js';

// The timeline: clients' needs (job posts) and talents' offers (service posts), newest first
export const buildFeed = async ({ admin = false, kind, userId } = {}) => {
  const hidden = admin ? {} : { hiddenByBan: { $ne: true } };
  const items = [];

  if (!kind || kind === 'need') {
    const jobs = await JobPost.find({ ...hidden, isActive: { $ne: false }, status: { $ne: 'cancelled' }, ...(userId ? { client: userId } : {}) })
      .populate('client', USER_FIELDS)
      .sort({ createdAt: -1 })
      .limit(200)
      .lean()
      .exec();
    jobs.forEach((job) => items.push(feNeed(feJob(job, { proposalsCount: job.proposalsCount, original: true }), feRate(job.client))));
  }

  if (!kind || kind === 'offer') {
    const services = await Service.find({ ...hidden, isActive: { $ne: false }, ...(userId ? { owner: userId } : {}) })
      .populate('owner', USER_FIELDS)
      .sort({ createdAt: -1 })
      .limit(200)
      .lean()
      .exec();
    services.forEach((service) => items.push(feOffer(service, { showHidden: admin })));
  }

  return items.sort((a, b) => (b.at || 0) - (a.at || 0));
};
