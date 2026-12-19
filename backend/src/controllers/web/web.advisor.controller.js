import AsyncHandler from 'express-async-handler';
import environment from '../../config/environment.js';
import { MARKETPLACE, HTTP_STATUS } from '../../config/constants.js';
import { Service, AdvisorChat } from '../../models/index.model.js';
import { AppError, logger } from '../../utils/index.util.js';
import { USER_FIELDS, send, assertId, fail } from './web.shared.js';

// ====================== Skillora Advisor (AI chat) ======================
// Works with Claude (Anthropic), ChatGPT (OpenAI) or Gemini (Google): the first key found in .env is used,
// or the one named in ADVISOR_PROVIDER. Answers are grounded in the platform rules and in real services
// from the database, so the assistant recommends things that actually exist on Skillora.

const CATEGORIES = {
  design: 'Graphic design / تصميم جرافيك', dev: 'Programming / برمجة', wood: 'Carpentry / نجارة', plumb: 'Plumbing / سباكة',
  photo: 'Photography / تصوير', law: 'Legal / محاماة', fit: 'Personal training / تدريب شخصي', event: 'Event planning / تنظيم فعاليات',
  cake: 'Cakes and sweets / صناعة الكيك والحلويات',
};

const pct = (r) => `${Math.round(r * 100)}%`;
const tiers = MARKETPLACE.COMMISSION_TIERS.map((t, i, all) => {
  const from = i === 0 ? 0 : all[i - 1].below;
  return t.below === Infinity ? `${from} EGP and above: ${pct(t.rate)}` : `${from} to ${t.below - 1} EGP: ${pct(t.rate)}`;
}).join('; ');

const PLATFORM_FACTS = `
About Skillora (facts you can rely on):
- Skillora is an Egyptian marketplace that connects clients with skilled people ("talents"), digital (design, programming...) and on-site (carpentry, plumbing...).
- Escrow: the client pays Skillora, the money is held safely and released to the talent only after the client confirms delivery. If the client does nothing, funds release automatically after ${environment.autoReleaseHours} hours from delivery.
- Clients can ask for revisions or open a dispute; in a dispute the funds are frozen and an admin reviews the chat, files and brief.
- Deposit: for jobs the minimum deposit is ${pct(MARKETPLACE.MIN_DEPOSIT_RATE)} of the agreed price.
- Platform commission taken from the talent's earnings: ${tiers}.
- Payment methods go through Paymob (cards, mobile wallets, Fawry).
- Talents must apply and be approved (ID check) before selling. Clients can post a job on the Deals Board and receive proposals, or order a service directly.
- Website sections: Explore (browse services), Work Showcase (short work videos), Deals Board (needs and offers), My orders, Tickets (support, cancellation, disputes).
- Categories: ${Object.values(CATEGORIES).join(', ')}.
- Currency is Egyptian pound (EGP / ج.م).`;

const systemPrompt = (user, services) => `You are "Skillora Advisor", the official assistant of the Skillora marketplace.
Your job: help ${user?.role === 'provider' ? 'this talent price, describe and improve their services and win clients' : 'this person find the right skill or service, write a clear brief, estimate a fair budget and use Skillora safely'}. You may also answer general questions politely.
${PLATFORM_FACTS}

Real services currently on Skillora (use ONLY these when recommending a specific service; never invent services, talents, prices or links):
${services.length ? services.map((s) => `- [${s.title}](/service/${s._id}) by ${s.owner?.name || 'a talent'}, category ${s.categories?.[0] || '-'}, price ${s.price ?? (s.priceRange ? `${s.priceRange.min}-${s.priceRange.max}` : '?')} EGP, rating ${(s.owner?.averageRating || s.averageRating || 0).toFixed?.(1) || 0}`).join('\n') : '- (no matching services right now: suggest posting a job on the Deals Board)'}

Rules:
- Reply in the same language the user writes in. If they write Egyptian Arabic, answer in clear, friendly Egyptian Arabic.
- Be accurate. If you are not sure, say so; do not guess numbers about Skillora beyond the facts above.
- Be concise: short paragraphs or a short list, no more than about 180 words unless the user asks for detail.
- Link services with the markdown links given above.
- Never ask for passwords, card numbers or codes, and never advise paying or contacting a talent outside Skillora (that removes the escrow protection).
- The user's name is ${user?.name || 'unknown'}.`;

// A few services that fit the last message (falls back to the best rated ones)
const STOP = new Set(['the', 'and', 'for', 'with', 'need', 'want', 'how', 'what', 'can', 'you', 'عايز', 'محتاج', 'ممكن', 'إزاي', 'ازاي', 'في', 'من', 'على', 'عن', 'اللي', 'انا', 'أنا']);
const relatedServices = async (text) => {
  const base = { hiddenByBan: { $ne: true }, isActive: { $ne: false } };
  const words = (text.toLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || []).filter((w) => !STOP.has(w)).slice(0, 8);
  const cats = Object.entries(CATEGORIES).filter(([k, v]) => words.some((w) => k.includes(w) || v.toLowerCase().includes(w))).map(([k]) => k);
  const esc = (w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const or = [
    ...words.map((w) => ({ title: { $regex: esc(w), $options: 'i' } })),
    ...words.map((w) => ({ description: { $regex: esc(w), $options: 'i' } })),
    ...(cats.length ? [{ categories: { $in: cats } }] : []),
  ];
  const pick = (q) => Service.find(q).populate('owner', USER_FIELDS).sort({ averageRating: -1, ordersCount: -1 }).limit(8).lean().exec();
  try {
    let list = or.length ? await pick({ ...base, $or: or }) : [];
    if (list.length < 3) list = [...list, ...(await pick(base))].filter((s, i, a) => a.findIndex((x) => String(x._id) === String(s._id)) === i).slice(0, 8);
    return list;
  } catch (error) {
    logger.warn(`[Advisor] service lookup failed: ${error.message}`);
    return [];
  }
};

// ---------- providers ----------
const timeoutSignal = (ms) => AbortSignal.timeout(ms);

const askAnthropic = async ({ key, model, system, messages }) => {
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST', signal: timeoutSignal(45000),
    headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model, max_tokens: 1000, system, messages }),
  });
  if (!r.ok) throw new Error(`Anthropic ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const d = await r.json();
  return d.content?.filter((p) => p.type === 'text').map((p) => p.text).join('\n').trim();
};

const askOpenAI = async ({ key, model, system, messages }) => {
  const r = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST', signal: timeoutSignal(45000),
    headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` },
    body: JSON.stringify({ model, max_tokens: 1000, temperature: 0.4, messages: [{ role: 'system', content: system }, ...messages] }),
  });
  if (!r.ok) throw new Error(`OpenAI ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const d = await r.json();
  return d.choices?.[0]?.message?.content?.trim();
};

const askGemini = async ({ key, model, system, messages }) => {
  const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
    method: 'POST', signal: timeoutSignal(45000),
    headers: { 'content-type': 'application/json', 'x-goog-api-key': key },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
      generationConfig: { temperature: 0.4, maxOutputTokens: 1000 },
    }),
  });
  if (!r.ok) throw new Error(`Gemini ${r.status}: ${(await r.text()).slice(0, 200)}`);
  const d = await r.json();
  return d.candidates?.[0]?.content?.parts?.map((p) => p.text || '').join('').trim();
};

const PROVIDERS = {
  anthropic: { key: () => environment.advisor.anthropicKey, model: () => environment.advisor.anthropicModel, ask: askAnthropic },
  openai: { key: () => environment.advisor.openaiKey, model: () => environment.advisor.openaiModel, ask: askOpenAI },
  gemini: { key: () => environment.advisor.geminiKey, model: () => environment.advisor.geminiModel, ask: askGemini },
};

const activeProvider = () => {
  const wanted = environment.advisor.provider;
  if (wanted && PROVIDERS[wanted]?.key()) return wanted;
  return Object.keys(PROVIDERS).find((p) => PROVIDERS[p].key()) || null;
};

export const advisorStatus = AsyncHandler(async (_req, res) => send(res, { enabled: !!activeProvider() }));

// The conversation is kept on the server, per user. The browser only sends the NEW question (and the chat id);
// the earlier turns come from the database, so nobody can inject fake assistant messages or read another user's chat.
const feChat = (c, full = false) => ({
  id: c._id.toString(),
  title: c.title || '',
  at: new Date(c.updatedAt).getTime(),
  ...(full ? { messages: c.messages.map((m) => ({ role: m.role, content: m.content })) } : {}),
});
const titleOf = (text) => { const t = text.replace(/\s+/g, ' ').trim(); return t.length > 48 ? `${t.slice(0, 48)}…` : t; };

export const advisorChats = AsyncHandler(async (req, res) => {
  const chats = await AdvisorChat.find({ user: req.user._id }).select('title updatedAt').sort({ updatedAt: -1 }).limit(100).exec();
  send(res, chats.map((c) => feChat(c)));
});

export const advisorChatGet = AsyncHandler(async (req, res) => {
  assertId(req.params.id);
  const chat = await AdvisorChat.findOne({ _id: req.params.id, user: req.user._id }).exec();
  if (!chat) throw fail('errPerm', HTTP_STATUS.NOT_FOUND);
  send(res, feChat(chat, true));
});

export const advisorChatDelete = AsyncHandler(async (req, res) => {
  assertId(req.params.id);
  const { deletedCount } = await AdvisorChat.deleteOne({ _id: req.params.id, user: req.user._id });
  if (!deletedCount) throw fail('errPerm', HTTP_STATUS.NOT_FOUND);
  send(res, { deleted: true });
});

export const advisorChat = AsyncHandler(async (req, res) => {
  const name = activeProvider();
  if (!name) throw new AppError('errAdvisorOff', 503);

  // Only the newest user message is taken from the request
  const incoming = [...req.body.messages].reverse().find((m) => m.role === 'user')?.content.trim();
  if (!incoming) throw new AppError('errAdvisorEmpty', HTTP_STATUS.BAD_REQUEST);

  let chat = null;
  if (req.body.chatId) {
    chat = await AdvisorChat.findOne({ _id: req.body.chatId, user: req.user._id }).exec();
    if (!chat) throw fail('errPerm', HTTP_STATUS.NOT_FOUND);
  }

  // Last 16 turns of the stored conversation + the new question, starting with the user (all providers need that)
  let messages = [...(chat ? chat.messages.slice(-15).map((m) => ({ role: m.role, content: m.content })) : []), { role: 'user', content: incoming }];
  while (messages.length && messages[0].role !== 'user') messages = messages.slice(1);

  const services = await relatedServices(incoming);
  const p = PROVIDERS[name];
  let text;
  try {
    text = await p.ask({ key: p.key(), model: p.model(), system: systemPrompt(req.user, services), messages });
    if (!text) throw new Error('empty answer');
  } catch (error) {
    logger.error(`[Advisor] ${name}: ${error.message}`);
    throw new AppError('errAdvisorFail', 502);
  }

  // Saved only after a real answer, so a failed try never leaves half a conversation behind
  if (!chat) chat = new AdvisorChat({ user: req.user._id, title: titleOf(incoming), messages: [] });
  chat.messages.push({ role: 'user', content: incoming }, { role: 'assistant', content: text });
  if (chat.messages.length > 200) chat.messages = chat.messages.slice(-200);
  await chat.save();

  send(res, { text, provider: name, chatId: chat._id.toString(), title: chat.title });
});
