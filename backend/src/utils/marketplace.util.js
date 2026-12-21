import crypto from 'node:crypto';
import { HTTP_STATUS, MARKETPLACE } from '../config/constants.js';
import environment from '../config/environment.js';
import { User, Order, Review } from '../models/index.model.js';
import { mediaDeleteQueue } from '../queue/index.queue.js';
import { AppError } from './AppError.util.js';
import { uploadMedia } from './cloudinary.util.js';
import logger from './logger.util.js';

// ---------------- Money ----------------

// Commission tiers by the agreed price: under 1,000 -> 20%, under 5,000 -> 15%, otherwise 10%
export const commissionRateOf = (price) => MARKETPLACE.COMMISSION_TIERS.find((tier) => price < tier.below).rate;
export const commissionOf = (price) => Math.round(price * commissionRateOf(price));
export const minDepositOf = (price) => Math.ceil(price * MARKETPLACE.MIN_DEPOSIT_RATE);
export const roundMoney = (value) => Number(Number(value).toFixed(2));

// ---------------- Text ----------------

export const detectLang = (text = '') => (/[\u0600-\u06FF]/.test(text) ? 'ar' : 'en');

// A stable colour for the card art, derived from the id
export const hueOf = (id) => parseInt(crypto.createHash('md5').update(String(id)).digest('hex').slice(0, 6), 16) % 360;

// ---------------- Trust score ----------------

// 0-100. Verified email, an approved talent profile, the average rating and the finished orders all raise it.
export const recalcTrust = async (userId) => {
  const user = await User.findById(userId).select('isEmailVerified talentStatus role').lean().exec();
  if (!user) return null;

  const [reviews, completed] = await Promise.all([
    Review.aggregate([{ $match: { reviewee: user._id, isActive: true } }, { $group: { _id: null, avg: { $avg: '$rating' }, n: { $sum: 1 } } }]),
    Order.countDocuments({ $or: [{ provider: user._id }, { client: user._id }], status: 'completed' }),
  ]);

  const avg = reviews[0]?.avg || 0;
  const score = 40 + (user.isEmailVerified ? 5 : 0) + (user.talentStatus === 'approved' ? 10 : 0) + avg * 7 + Math.min(completed, 15);
  const trustScore = Math.max(0, Math.min(100, Math.round(score)));

  await User.updateOne({ _id: user._id }, { trustScore }).exec();
  return trustScore;
};

// ---------------- Media ----------------

const MEDIA_RULES = {
  image: { mimes: /^image\/(jpeg|png|webp|gif)$/, maxMb: 10 },
  video: { mimes: /^video\/(mp4|webm)$/, maxMb: 10 },
  file: { mimes: /^(application\/pdf|application\/msword|application\/vnd\.openxmlformats-officedocument\.[\w.\-]+|text\/plain)$/, maxMb: 5 },
};

// Without Cloudinary a file is kept inside the post (【entity-MongoDB¦canonical_name=MongoDB】): photos up to 3MB, videos up to 4MB, documents up to 1MB
const INLINE_MAX_MB = { image: 3, video: 4, file: 1 };
const cloudinaryReady = () => Boolean(environment.cloudinary.cloudinaryCloudName && environment.cloudinary.cloudinaryApiKey && environment.cloudinary.cloudinaryApiSecret);

const parseDataUrl = (url) => {
  const match = /^data:([\w.+\-/]+);base64,(.+)$/s.exec(url);
  if (!match) return null;
  return { mime: match[1], buffer: Buffer.from(match[2], 'base64') };
};

/**
 * Turns the media list sent by the website into stored media.
 * - items that are already hosted (http/https) are kept
 * - items sent as data URLs are checked again (type and size) and uploaded to Cloudinary
 * In development, when Cloudinary is not configured, the data URL is kept so the website still works.
 */
export const processMedia = async (items = [], { folder = 'skillora_posts', previous = [] } = {}) => {
  if (!Array.isArray(items)) throw new AppError('Media must be an array.', HTTP_STATUS.BAD_REQUEST);
  if (items.length > 4) throw new AppError('errMediaMax', HTTP_STATUS.BAD_REQUEST);

  const stored = [];

  for (const item of items) {
    const kind = ['image', 'video', 'file'].includes(item?.kind) ? item.kind : null;
    if (!kind || typeof item.url !== 'string') throw new AppError('errMediaType', HTTP_STATUS.BAD_REQUEST);

    if (/^https?:\/\//.test(item.url)) {
      const known = previous.find((media) => media.url === item.url);
      stored.push({ kind, name: item.name, url: item.url, public_id: known?.public_id });
      continue;
    }

    const parsed = parseDataUrl(item.url);
    if (!parsed || !MEDIA_RULES[kind].mimes.test(parsed.mime)) throw new AppError('errMediaType', HTTP_STATUS.BAD_REQUEST);
    if (parsed.buffer.length > MEDIA_RULES[kind].maxMb * 1024 * 1024) throw new AppError('errMediaSize', HTTP_STATUS.BAD_REQUEST);

    // 1) Cloudinary, when it is configured
    if (cloudinaryReady()) {
      try {
        const uploaded = await uploadMedia(parsed.buffer, { folder });
        stored.push({ kind, name: item.name, url: uploaded.url, public_id: uploaded.publicId });
        continue;
      } catch (error) {
        logger.warn(`[Media] Cloudinary refused the upload (${error.message}). Check CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET in .env. The file is kept inside the post instead.`);
      }
    }

    // 2) No Cloudinary (or it failed): small files stay inside the post, so publishing never depends on an external storage.
    // The website shrinks photos before sending them, so this is enough for photos. Big videos need Cloudinary.
    if (parsed.buffer.length > INLINE_MAX_MB[kind] * 1024 * 1024) throw new AppError('errMediaStorage', HTTP_STATUS.BAD_REQUEST);
    stored.push({ kind, name: item.name, url: item.url });
  }

  // Files that were removed from the post are deleted from Cloudinary
  const keptUrls = new Set(stored.map((media) => media.url));
  for (const old of previous) {
    if (old.public_id && !keptUrls.has(old.url)) {
      await mediaDeleteQueue.add('delete-media', { publicId: old.public_id }).catch(() => {});
    }
  }

  return stored;
};

// One image (profile photo), sent as a data URL or an https link
export const processAvatar = async (value, previous) => {
  if (!value) return previous;
  if (/^https?:\/\//.test(value)) return value;
  const [stored] = await processMedia([{ kind: 'image', url: value, name: 'avatar' }], { folder: 'skillora_avatars' });
  return stored.url;
};

// Files that only admins may open (a photo next to the ID card, extra documents).
// They are uploaded as "authenticated" assets: nobody can open them without a signed link.
export const processPrivateFile = async (file, folder = 'skillora_private') => {
  const parsed = parseDataUrl(file?.url || '');
  const allowed = /^(image\/(jpeg|png|webp)|application\/pdf)$/;
  if (!parsed || !allowed.test(parsed.mime)) throw new AppError('errMediaType', HTTP_STATUS.BAD_REQUEST);
  if (parsed.buffer.length > 10 * 1024 * 1024) throw new AppError('errMediaSize', HTTP_STATUS.BAD_REQUEST);

  try {
    const uploaded = await uploadMedia(parsed.buffer, { folder, type: 'authenticated' });
    return { name: file.name, url: uploaded.url, public_id: uploaded.publicId, resourceType: uploaded.resourceType };
  } catch (error) {
    logger.error(`[Media] Private upload failed: ${error.message} (http ${error.http_code || '?'})`);
    if (!environment.isDevelopment) throw new AppError('File upload failed. Please try again.', HTTP_STATUS.INTERNAL_ERROR);
    logger.warn(`[Media] Private upload failed in development, keeping the file inline: ${error.message}`);
    return { name: file.name, url: file.url };
  }
};