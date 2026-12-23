import { nameOf, tr } from '../../utils/i18n.util.js';
import { Translation } from '../../models/Translation.model.js';
import crypto from 'node:crypto';
import AsyncHandler from 'express-async-handler';
import environment from '../../config/environment.js';
import { Service, Order, Payment, User } from '../../models/index.model.js';
import redisClient from '../../redis/redisClient.js';
import { logger } from '../../utils/index.util.js';
import { commissionOf } from '../../utils/marketplace.util.js';
import { feService } from '../../utils/webSerializer.util.js';
import { USER_FIELDS, isAdmin, send } from './web.shared.js';
import { buildFeed } from './web.feed.js';
import { paymentMethods } from './web.orderEngine.js';

// ====================== Public settings for the website ======================

// Client ids are public by design (they are shown in the browser). The website uses them to open the Google / Facebook windows.
export const publicConfig = AsyncHandler(async (_req, res) => {
  send(res, { googleClientId: environment.google.clientId || null, facebookAppId: environment.facebook.appId || null, payments: paymentMethods() });
});

// ====================== Timeline / gallery ======================

export const feed = AsyncHandler(async (req, res) => {
  const kind = ['need', 'offer'].includes(req.query.kind) ? req.query.kind : undefined;
  send(res, await buildFeed({ admin: isAdmin(req), kind }));
});

// Every video that talents attached to their services, newest first
export const reels = AsyncHandler(async (_req, res) => {
  const services = await Service.find({ hiddenByBan: { $ne: true }, isActive: { $ne: false }, 'media.kind': 'video' })
    .populate('owner', USER_FIELDS)
    .sort({ createdAt: -1 })
    .limit(60)
    .lean()
    .exec();

  const items = [];
  services.forEach((service) => {
    service.media
      .filter((media) => media.kind === 'video')
      .forEach((media, index) => {
        items.push({
          id: `${service._id}-${index}`,
          sid: service._id.toString(),
          en: tr(service, 'title', 'en'),
          ar: tr(service, 'title', 'ar'),
          views: service.viewsCount || 0,
          likes: Math.round((service.viewsCount || 0) * (0.05 + (parseInt(service._id.toString().slice(-2), 16) % 8) / 100)),
          url: media.url,
          service: feService(service),
        });
      });
  });

  send(res, items);
});

// ====================== Talent earnings ======================

export const earnings = AsyncHandler(async (req, res) => {
  const orders = await Order.find({ provider: req.user._id, status: { $in: ['in_progress', 'delivered', 'completed'] } })
    .select('createdAt title service totalPrice status paidAmount')
    .sort({ createdAt: -1 })
    .limit(500)
    .lean()
    .exec();

  send(
    res,
    orders.map((order) => {
      const gross = order.totalPrice;
      const fee = commissionOf(gross);
      return { id: order._id.toString(), at: new Date(order.createdAt).getTime(), sid: order.service?.toString(), title: order.title, gross, fee, net: gross - fee, paid: order.status === 'completed' };
    })
  );
});

export const transactions = AsyncHandler(async (req, res) => { const [me, list] = await Promise.all([User.findById(req.user._id).select('walletBalance').lean(), Payment.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(200).lean()]); send(res, { balance: me?.walletBalance || 0, list: list.map((x) => ({ id: x._id.toString(), at: new Date(x.createdAt).getTime(), amount: x.amount, type: x.type, gateway: x.gateway, status: x.status, order: x.order?.toString(), note: x.metadata?.note || '', from: x.metadata?.from || '' })) }); });

// ====================== Translation ======================
// Arabic text becomes English and any other text becomes Arabic.
// Order of work: the saved translations (the demo posts are there already) -> the Anthropic API (when a key is set) -> a free web translator.
// The answers are kept in MongoDB (not in Redis, so no Redis requests are used).

// The key of a saved translation: the target language and the text with its spaces normalised (the seed uses the same rule)
const norm = (text) => text.replace(/\s+/g, ' ').trim();
const sha = (text) => crypto.createHash('sha1').update(text).digest('hex');
const hasArabic = (text) => (text.match(/[\u0600-\u06FF]/g) || []).length > (text.match(/[A-Za-z]/g) || []).length * 0.3;

// Long texts are cut at line or sentence ends, so every request stays small
const chunksOf = (text, size = 1200) => {
  const parts = text.split(/(?<=[.!?؟\n])\s+/);
  const out = [];
  parts.forEach((part) => {
    if (out.length && (out[out.length - 1] + ' ' + part).length <= size) out[out.length - 1] += ' ' + part;
    else out.push(part);
  });
  return out;
};
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const viaAnthropic = async (text, to) => {
  const { apiKey, model } = environment.translation;
  if (!apiKey) return null;
  const response = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model, max_tokens: 1500, system: `You translate marketplace posts into ${to === 'ar' ? 'Egyptian-friendly Modern Standard Arabic' : 'English'}. Reply with the translation only, no notes.`, messages: [{ role: 'user', content: text }] }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok) throw new Error(`Anthropic answered ${response.status}`);
  const data = await response.json();
  return data.content?.find((part) => part.type === 'text')?.text?.trim() || null;
};

// Free web translators. When one of them refuses (a 429 "too many requests" is common for free services) it rests for a minute and the next one answers.
const googleChunk = async (chunk, to) => {
  for (let attempt = 0; attempt < 2; attempt++) {
    const response = await fetch('https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&dt=t&tl=' + to, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: 'q=' + encodeURIComponent(chunk),
      signal: AbortSignal.timeout(8000),
    });
    if (response.status === 429 && attempt === 0) { await pause(700); continue; }
    if (!response.ok) throw new Error(`Google translator answered ${response.status}`);
    const data = await response.json();
    return (data?.[0] || []).map((row) => row?.[0] || '').join('');
  }
  return '';
};
const viaGoogle = async (text, to) => {
  const out = [];
  for (const chunk of chunksOf(text)) out.push(await googleChunk(chunk, to));
  return out.join(' ').trim() || null;
};

const LINGVA = ['https://lingva.ml', 'https://lingva.garudalinux.org'];
const viaLingva = async (text, to) => {
  const out = [];
  for (const chunk of chunksOf(text, 700)) {
    let done = '';
    for (const host of LINGVA) {
      try {
        const response = await fetch(`${host}/api/v1/auto/${to}/${encodeURIComponent(chunk)}`, { signal: AbortSignal.timeout(8000) });
        if (!response.ok) continue;
        done = (await response.json())?.translation || '';
        if (done) break;
      } catch { /* the next host */ }
    }
    if (!done) throw new Error('Lingva did not answer');
    out.push(done);
  }
  return out.join(' ').trim() || null;
};

const viaMyMemory = async (text, to) => {
  const out = [];
  for (const chunk of chunksOf(text, 450)) {
    const response = await fetch(`https://api.mymemory.translated.net/get?q=${encodeURIComponent(chunk)}&langpair=${to === 'ar' ? 'en|ar' : 'ar|en'}`, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error(`MyMemory answered ${response.status}`);
    const data = await response.json();
    const answer = data?.responseData?.translatedText || '';
    if (/MYMEMORY WARNING|QUERY LENGTH LIMIT/i.test(answer)) throw new Error('MyMemory limit reached');
    out.push(answer);
  }
  return out.join(' ').trim() || null;
};

const PROVIDERS = [['anthropic', viaAnthropic], ['google', viaGoogle], ['lingva', viaLingva], ['mymemory', viaMyMemory]];
const restingUntil = new Map(); // provider -> time it may be asked again

export const translate = AsyncHandler(async (req, res) => {
  const text = req.body.text;
  const to = hasArabic(text) ? 'en' : 'ar';
  const hash = sha(`${to}:${norm(text)}`);

  const saved = await Translation.findOne({ hash }).lean().exec();
  if (saved) return send(res, { text: saved.text, to });

  let translated = null;
  for (const [name, provider] of PROVIDERS) {
    if ((restingUntil.get(name) || 0) > Date.now()) continue;
    try {
      translated = await provider(text, to);
      if (translated && norm(translated) !== norm(text)) break;
      translated = null;
    } catch (error) {
      logger.error(`[Translate] ${name}: ${error.message}`);
      restingUntil.set(name, Date.now() + 60 * 1000);
    }
  }
  if (translated) await Translation.create({ hash, to, text: translated }).catch(() => {});
  send(res, { text: translated, to });
});

// ====================== Smart match ======================

const ORACLE_KEYS = {
  design: ['logo', 'brand', 'poster', 'design', 'flyer', 'social media', 'لوجو', 'هوية', 'تصميم', 'بوستر', 'سوشيال', 'شعار'],
  dev: ['website', 'web ', 'app', 'landing', 'react', 'code', 'موقع', 'تطبيق', 'برمجة', 'صفحة'],
  wood: ['kitchen', 'cabinet', 'furniture', 'wood', 'carpent', 'مطبخ', 'نجار', 'خشب', 'دولاب', 'اثاث', 'أثاث'],
  plumb: ['leak', 'pipe', 'plumb', 'bathroom', 'تسريب', 'سباك', 'حمام', 'مواسير'],
  photo: ['photo', 'shoot', 'wedding', 'camera', 'تصوير', 'فوتوجراف', 'فرح', 'صور'],
  law: ['contract', 'lawyer', 'legal', 'court', 'عقد', 'محامي', 'محامى', 'قانون', 'قضية'],
  fit: ['training', 'gym', 'workout', 'diet', 'تمرين', 'لياقة', 'مدرب', 'رجيم'],
  event: ['event', 'party', 'birthday', 'planner', 'decor', 'حفلة', 'عيد ميلاد', 'تنظيم', 'مناسبة', 'ديكور'],
  cake: ['cake', 'dessert', 'cupcake', 'bakery', 'sweets', 'كيك', 'تورتة', 'تورته', 'حلويات', 'جاتوه'],
};

// The text is classified by keywords (a language model can replace this step) and the ranking is always computed from real profile data.
export const match = AsyncHandler(async (req, res) => {
  const q = req.body.text.toLowerCase();

  const hits = Object.entries(ORACLE_KEYS)
    .map(([cat, words]) => [cat, words.filter((word) => q.includes(word)).length])
    .filter(([, n]) => n > 0)
    .sort((a, b) => b[1] - a[1]);

  if (!hits.length) return send(res, { unclear: true, cats: [], providers: [] });

  const cats = hits.slice(0, 2).map(([cat, n]) => ({ cat, score: n / hits[0][1] }));
  const urgent = /urgent|asap|rush|مستعجل|بسرعة/.test(q);
  const budgetMatch = q.match(/(\d[\d,.]*)\s*(egp|جنيه|ج\.م|le\b)/);
  const budget = budgetMatch ? Number(budgetMatch[1].replace(/[,.]/g, '')) : null;
  const words = q.split(/[^\p{L}\p{N}]+/u).filter((word) => word.length > 3);

  const services = await Service.find({ categories: { $in: cats.map((c) => c.cat) }, hiddenByBan: { $ne: true }, isActive: { $ne: false } })
    .populate('owner', USER_FIELDS)
    .limit(300)
    .lean()
    .exec();

  const byOwner = new Map();
  services.forEach((service) => {
    if (!service.owner) return;
    const key = service.owner._id.toString();
    if (!byOwner.has(key)) byOwner.set(key, { owner: service.owner, services: [] });
    byOwner.get(key).services.push(feService(service));
  });

  const catScore = (cat) => cats.find((c) => c.cat === cat)?.score || 0;

  const providers = [...byOwner.values()]
    .map(({ owner, services: list }) => {
      const sorted = list.sort((a, b) => a.price - b.price);
      const cs = Math.max(...sorted.map((s) => catScore(s.cat)));
      const cat = sorted.find((s) => catScore(s.cat) === cs).cat;
      const trust = Math.round(owner.trustScore ?? 50);
      const rt = Math.round((owner.averageRating || 0) * 10) / 10;
      const jobsN = sorted.reduce((sum, s) => sum + s.jobs, 0);
      const kw = sorted.some((s) => words.some((word) => s.en.toLowerCase().includes(word)));
      const fit = budget ? sorted[0].price <= budget * 1.2 : null;
      const score = 0.45 * cs + 0.25 * (trust / 100) + 0.15 * (rt / 5) + 0.1 * Math.min(jobsN / 300, 1) + (kw ? 0.05 : 0) + (fit === null ? 0 : fit ? 0.1 : -0.1);

      const reasons = [['rMatch', cat]];
      if (trust >= 85) reasons.push(['rTrust', trust]);
      if (rt >= 4.7) reasons.push(['rRating', rt]);
      if (jobsN >= 100) reasons.push(['rJobs', jobsN]);
      if (fit) reasons.push(['rBudget', 0]);
      if (kw) reasons.push(['rKeyword', 0]);

      return { name: nameOf(owner, 'en'), na: nameOf(owner, 'ar'), by: owner.email, av: owner.avatar || '', trust, rt, jobs: jobsN, cat, services: sorted, from: sorted[0].price, reasons, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  send(res, { unclear: false, cats, urgent, budget, confidence: hits[0][1] >= 3 ? 'high' : hits[0][1] === 2 ? 'medium' : 'low', providers });
});
