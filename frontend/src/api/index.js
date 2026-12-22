import { web } from "./http";
import { USE_MOCK, getCur, setTalentStatus, findUser, banOf, isBanned, setBan, clearBan, bannedCount, allUsers, setUserRoleLocal, removeUserLocal } from "./auth";
import { tracked } from "./bus";
import { S, REELS, CATS } from "../mock/data";
import { HOLD_DAYS, MIN_DEPOSIT, commissionOf, readFile } from "../utils";

const wait = (v, ms = 200) => new Promise((r) => setTimeout(() => r(v), ms)), un = (r) => r.data.data, D = 864e5, NOW = Date.now();
const fail = (k) => wait().then(() => { throw new Error(k); });
let uid = 100; const nid = () => ++uid;
// Deleted services are remembered, so old orders that point to them still have a service to show
const gone = {};
const sv = (sid) => S.find((s) => s.id === sid) || gone[sid], withSvc = (o) => ({ ...o, service: sv(o.sid) });

// ===== Mock data (replaced by the backend later) =====
let orders = [
  { id: 1, sid: 1, status: "delivered", hrs: 36, client: "demo@skillora.com", cn: "Demo User", at: NOW - 3 * D, price: 1200, paid: 1200 },
  { id: 2, sid: 3, status: "awaiting_payment", client: "demo@skillora.com", cn: "Demo User", at: NOW - 2 * D, price: 9000, paid: 0 },
  { id: 3, sid: 5, status: "brief_sent", client: "demo@skillora.com", cn: "Demo User", at: NOW - D, price: 1800, paid: 0 },
  { id: 4, sid: 8, status: "in_escrow", client: "ahmed@mail.com", cn: "Ahmed Hassan", at: NOW - 5 * D, price: 1100, paid: 300 },
  { id: 5, sid: 8, status: "completed", client: "demo@skillora.com", cn: "Demo User", at: NOW - 20 * D, price: 1100, paid: 1100 },
];
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const ST = ["brief_sent", "awaiting_payment", "in_escrow", "delivered", "completed", "completed", "completed", "cancelled", "refunded"];
const hist = Array.from({ length: 70 }, (_, i) => ({ id: 1000 + i, sid: S[Math.floor(rnd() * S.length)].id, status: ST[Math.floor(rnd() * ST.length)], cn: "Client " + (i + 1), at: NOW - Math.floor(rnd() ** 1.5 * 400) * D - Math.floor(rnd() * D) }));
const allOrders = () => [...orders, ...hist].sort((a, b) => b.at - a.at).map(withSvc).map((o) => ({ ...o, live: S.some((s) => s.id === o.sid), clientEmail: o.client || null, talentEmail: o.service?.by || null }));

let jobs = [
  { id: 1, title: "Logo for a youth burger brand", desc: "We are opening a burger place for young people. We need a bold logo with bright, crazy colors and a simple icon.", cat: "design", min: 800, max: 1500, status: "open", client: "demo@skillora.com", cn: "Demo User", at: NOW - D },
  { id: 2, title: "Ù…Ø·Ù„ÙˆØ¨ Ù…Ø·Ø¨Ø® Ø®Ø´Ø¨ Ø¨Ù…Ù‚Ø§Ø³ 3Ã—3 Ù…ØªØ±", desc: "Ù…Ø·Ø¨Ø® Ø¨ØªØµÙ…ÙŠÙ… Ø­Ø¯ÙŠØ« ÙˆÙ…Ù‚Ø§Ø¨Ø¶ Ù…Ø®ÙÙŠØ©ØŒ ÙˆØ§Ù„Ù…Ù‚Ø§Ø³Ø§Øª Ø¨Ø¹Ø¯ Ø§Ù„Ù…Ø¹Ø§ÙŠÙ†Ø© ÙÙŠ Ø§Ù„Ù…ÙƒØ§Ù†.", cat: "wood", min: 7000, max: 12000, status: "in_progress", client: "demo@skillora.com", cn: "Demo User", at: NOW - 6 * D, price: 9500, paid: 9500, escrow: "held", acceptedBy: "hassan@mail.com" },
  { id: 3, title: "ØµÙØ­Ø© Ù‡Ø¨ÙˆØ· Ù„Ø¹ÙŠØ§Ø¯Ø© Ø£Ø³Ù†Ø§Ù†", desc: "ØµÙØ­Ø© ÙˆØ§Ø­Ø¯Ø© Ø¨Ø§Ù„Ø¹Ø±Ø¨ÙŠ ÙˆØ§Ù„Ø¥Ù†Ø¬Ù„ÙŠØ²ÙŠ ÙÙŠÙ‡Ø§ Ø­Ø¬Ø² Ù…ÙˆØ§Ø¹ÙŠØ¯ ÙˆØ§Ù„Ø£Ø³Ø¹Ø§Ø± ÙˆØ®Ø±ÙŠØ·Ø© Ø§Ù„Ù…ÙˆÙ‚Ø¹. Ø§Ù„Ù…Ø­ØªÙˆÙ‰ Ù‡ÙŠØªØ³Ù„Ù… Ø¬Ø§Ù‡Ø².", cat: "dev", min: 2000, max: 4000, status: "open", client: "ahmed@mail.com", cn: "Ahmed Hassan", at: NOW - 3 * D },
  { id: 4, title: "Wedding photography, 4 hours", desc: "Ceremony and family photos, 150 edited images.", cat: "photo", min: 1500, max: 2500, status: "disputed", client: "demo@skillora.com", cn: "Demo User", at: NOW - 12 * D, price: 2000, paid: 2000, escrow: "held", acceptedBy: "nour@mail.com", dispute: { at: NOW - 2 * D, hold: NOW + 5 * D, by: "client", reason: "Only 40 images were delivered." } },
  { id: 5, title: "Social media pack: 12 posts and 3 stories", desc: "Posts for a bakery, brand colors attached.", cat: "design", min: 900, max: 1300, status: "completed", client: "ahmed@mail.com", cn: "Ahmed Hassan", at: NOW - 30 * D, price: 1100, paid: 1100, escrow: "released", acceptedBy: "talent@skillora.com" },
  { id: 6, title: "Ø¥ØµÙ„Ø§Ø­ ØªØ³Ø±ÙŠØ¨ ÙÙŠ Ø§Ù„Ø­Ù…Ø§Ù…", desc: "ÙÙŠÙ‡ ØªØ³Ø±ÙŠØ¨ ØªØ­Øª Ø§Ù„Ø­ÙˆØ¶ ÙˆÙ…Ø­ØªØ§Ø¬ Ø²ÙŠØ§Ø±Ø© Ø®Ù„Ø§Ù„ 24 Ø³Ø§Ø¹Ø©.", cat: "plumb", min: 250, max: 500, status: "disputed", client: "ahmed@mail.com", cn: "Ahmed Hassan", at: NOW - 20 * D, price: 350, paid: 350, escrow: "held", acceptedBy: "sameh@mail.com", dispute: { at: NOW - 9 * D, hold: NOW - 2 * D, by: "talent", reason: "The client was not at home at the agreed time." } },
];
let proposals = [
  { id: 1, job: 1, by: "talent@skillora.com", bn: "Mona Adel", price: 1200, days: 4, text: "I have designed identities for three food brands. You get 3 concepts and 2 revisions.", status: "pending", at: NOW - 20 * 36e5 },
  { id: 2, job: 1, by: "youssef@mail.com", bn: "Youssef Ali", price: 1000, days: 6, text: "Logo with a full brand kit.", status: "pending", at: NOW - 18 * 36e5 },
  { id: 3, job: 1, by: "salma@mail.com", bn: "Salma Reda", price: 1400, days: 3, text: "Hand-drawn style, delivered in 3 days.", status: "pending", at: NOW - 10 * 36e5 },
  { id: 4, job: 3, by: "omar@mail.com", bn: "Omar Khaled", price: 3000, days: 7, text: "Ù‡Ø¹Ù…Ù„ Ø§Ù„ØµÙØ­Ø© Ø¨Ù€ React Ø³Ø±ÙŠØ¹Ø© ÙˆÙ…ØªØ¬Ø§ÙˆØ¨Ø© Ù…Ø¹ ÙƒÙ„ Ø§Ù„Ø£Ø¬Ù‡Ø²Ø©.", status: "pending", at: NOW - 2 * D },
  { id: 5, job: 2, by: "hassan@mail.com", bn: "Hassan Fathy", price: 9500, days: 21, text: "Ø®Ø´Ø¨ Ø·Ø¨ÙŠØ¹ÙŠ Ù…Ø¹ Ø§Ù„ØªØ±ÙƒÙŠØ¨ ÙˆØ§Ù„ØªØ³Ù„ÙŠÙ….", status: "accepted", at: NOW - 5 * D },
  { id: 6, job: 4, by: "nour@mail.com", bn: "Nour Salah", price: 2000, days: 1, text: "Two photographers on the day.", status: "accepted", at: NOW - 11 * D },
  { id: 7, job: 5, by: "talent@skillora.com", bn: "Mona Adel", price: 1100, days: 5, text: "Consistent pack in your brand colors.", status: "accepted", at: NOW - 29 * D },
  { id: 8, job: 6, by: "sameh@mail.com", bn: "Sameh Nour", price: 350, days: 1, text: "Ø£Ù‚Ø¯Ø± Ø£Ø¬ÙŠÙ„Ùƒ Ø¨ÙƒØ±Ø© Ø§Ù„ØµØ¨Ø­.", status: "accepted", at: NOW - 19 * D },
];
// Reviews between clients and talents (ref = "job:ID" or "order:ID")
let reviews = [
  { id: 1, about: "talent@skillora.com", by: "ahmed@mail.com", bn: "Ahmed Hassan", ref: "job:5", rating: 5, text: "Delivered earlier than promised and the result was perfect.", at: NOW - 25 * D },
  { id: 2, about: "talent@skillora.com", by: "laila@mail.com", bn: "Laila Fawzy", ref: "job:90", rating: 5, text: "ØªÙˆØ§ØµÙ„ ÙˆØ§Ø¶Ø­ Ø¬Ø¯Ø§. Ù‡ØªØ¹Ø§Ù…Ù„ Ù…Ø¹Ø§Ù‡Ø§ ØªØ§Ù†ÙŠ.", at: NOW - 40 * D },
  { id: 3, about: "talent@skillora.com", by: "karim@mail.com", bn: "Karim Adel", ref: "job:91", rating: 4, text: "Great work, one revision needed.", at: NOW - 60 * D },
  { id: 4, about: "ahmed@mail.com", by: "talent@skillora.com", bn: "Mona Adel", ref: "job:5", rating: 5, text: "Clear brief and quick payment.", at: NOW - 24 * D },
  { id: 5, about: "demo@skillora.com", by: "nour@mail.com", bn: "Nour Salah", ref: "job:92", rating: 5, text: "Ø·Ù„Ø¨ ÙˆØ§Ø¶Ø­ ÙˆØ¯ÙØ¹ Ø³Ø±ÙŠØ¹. Ø´ÙƒØ±Ø§.", at: NOW - 15 * D },
];
const statsOf = (email) => { const l = reviews.filter((r) => r.about === email); return { count: l.length, avg: l.length ? Math.round((l.reduce((a, r) => a + r.rating, 0) / l.length) * 10) / 10 : 0 }; };
let tickets = [
  { id: 1, type: "support", subject: "How do I change my payout method?", status: "closed", by: "talent@skillora.com", bn: "Mona Adel", participants: ["talent@skillora.com"], at: NOW - 20 * D, upd: NOW - 18 * D, msgs: [{ f: "talent", n: "Mona Adel", text: "Where can I change how I get paid?", at: NOW - 20 * D }, { f: "admin", n: "Skillora Support", text: "Payout settings will be in your profile soon. Closing this ticket.", at: NOW - 18 * D }] },
  { id: 2, type: "conference", subject: "Delivered files do not match the brief", status: "in_progress", by: "demo@skillora.com", bn: "Demo User", ref: "job:4", participants: ["demo@skillora.com", "nour@mail.com"], at: NOW - 2 * D, upd: NOW - D, msgs: [{ f: "client", n: "Demo User", text: "Only 40 images were delivered, the brief says 150.", at: NOW - 2 * D }, { f: "admin", n: "Skillora Support", text: "We invited the talent to this chat. Please share the delivery links.", at: NOW - D }] },
  { id: 3, type: "support", subject: "I cannot upload a file", status: "open", by: "ahmed@mail.com", bn: "Ahmed Hassan", participants: ["ahmed@mail.com"], at: NOW - 3 * 36e5, upd: NOW - 3 * 36e5, msgs: [{ f: "client", n: "Ahmed Hassan", text: "The upload button does nothing on my phone.", at: NOW - 3 * 36e5 }] },
];
let apps = [
  { id: 1, name: "Youssef Ali Hassan Mahmoud", phone: "01012345678", email: "youssef@mail.com", job: "photo", other: "", bio: "Wedding and product photographer with six years of experience.", selfie: "selfie-with-id.jpg", extra: ["portfolio.pdf"], status: "pending", at: NOW - 2 * D },
  { id: 2, name: "Salma Reda Ibrahim Nasr", phone: "01155556666", email: "salma@mail.com", job: "other", other: "Calligraphy", bio: "Arabic calligraphy for logos, packaging and wall art.", selfie: "selfie-with-id.png", extra: [], status: "pending", at: NOW - D },
];
const chats = { "order-1": [{ f: "talent", n: "Mona Adel", text: "Final files are uploaded. Let me know what you think.", at: NOW - 4 * 36e5 }] };

// Translations of the demo posts (in production an AI translation service does this)
const TR = new Map();
const pair = (a, b) => { TR.set(a, b); TR.set(b, a); };
S.forEach((s) => pair(s.en, s.ar));
[["Logo and a complete brand identity for restaurants and cafes: 3 concepts, 2 revision rounds, and all files ready for print and social media.", "Ù„ÙˆØ¬Ùˆ ÙˆÙ‡ÙˆÙŠØ© Ø¨ØµØ±ÙŠØ© ÙƒØ§Ù…Ù„Ø© Ù„Ù„Ù…Ø·Ø§Ø¹Ù… ÙˆØ§Ù„ÙƒØ§ÙÙŠÙ‡Ø§Øª: 3 Ø£ÙÙƒØ§Ø± ÙˆØ¬ÙˆÙ„ØªÙŠÙ† ØªØ¹Ø¯ÙŠÙ„ ÙˆÙƒÙ„ Ø§Ù„Ù…Ù„ÙØ§Øª Ø¬Ø§Ù‡Ø²Ø© Ù„Ù„Ø·Ø¨Ø§Ø¹Ø© ÙˆØ§Ù„Ø³ÙˆØ´ÙŠØ§Ù„ Ù…ÙŠØ¯ÙŠØ§."],
 ["A fast, responsive landing page built with React. Includes a contact form, SEO basics and help with publishing.", "ØµÙØ­Ø© Ù‡Ø¨ÙˆØ· Ø³Ø±ÙŠØ¹Ø© ÙˆÙ…ØªØ¬Ø§ÙˆØ¨Ø© Ù…Ø¨Ù†ÙŠØ© Ø¨Ù€ ReactØŒ ÙˆÙÙŠÙ‡Ø§ ÙÙˆØ±Ù… ØªÙˆØ§ØµÙ„ ÙˆØ£Ø³Ø§Ø³ÙŠØ§Øª SEO ÙˆÙ…Ø³Ø§Ø¹Ø¯Ø© ÙÙŠ Ø§Ù„Ù†Ø´Ø±."],
 ["Custom kitchen cabinets measured on site after inspection, moisture-resistant wood and full installation with a warranty.", "Ù†Ø¬Ø§Ø±Ø© Ù…Ø·Ø§Ø¨Ø® Ø¨Ù…Ù‚Ø§Ø³Ø§Øª Ø§Ù„Ù…ÙƒØ§Ù† Ø¨Ø¹Ø¯ Ø§Ù„Ù…Ø¹Ø§ÙŠÙ†Ø©ØŒ Ø®Ø´Ø¨ Ù…Ù‚Ø§ÙˆÙ… Ù„Ù„Ø±Ø·ÙˆØ¨Ø© ÙˆØªØ±ÙƒÙŠØ¨ ÙƒØ§Ù…Ù„ Ù…Ø¹ Ø¶Ù…Ø§Ù† Ø¹Ù„Ù‰ Ø§Ù„ØªÙ†ÙÙŠØ°."],
 ["Finding and fixing water and pipe leaks with modern tools, with a warranty on the repair.", "ÙƒØ´Ù ÙˆØ¥ØµÙ„Ø§Ø­ ØªØ³Ø±ÙŠØ¨Ø§Øª Ø§Ù„Ù…ÙŠØ§Ù‡ ÙˆØ§Ù„Ù…ÙˆØ§Ø³ÙŠØ± Ø¨Ø£Ø¯ÙˆØ§Øª Ø­Ø¯ÙŠØ«Ø©ØŒ Ù…Ø¹ Ø¶Ù…Ø§Ù† Ø¹Ù„Ù‰ Ø§Ù„Ø¥ØµÙ„Ø§Ø­."],
 ["Clean product photos with natural lighting. 20 edited images delivered in 3 days, ready for your store and social media.", "ØµÙˆØ± Ù…Ù†ØªØ¬Ø§Øª Ù†Ø¸ÙŠÙØ© Ø¨Ø¥Ø¶Ø§Ø¡Ø© Ø·Ø¨ÙŠØ¹ÙŠØ©. 20 ØµÙˆØ±Ø© Ù…Ø¹Ø¯Ù‘Ù„Ø© ØªØªØ³Ù„Ù… Ø®Ù„Ø§Ù„ 3 Ø£ÙŠØ§Ù… ÙˆØ¬Ø§Ù‡Ø²Ø© Ù„Ù…ØªØ¬Ø±Ùƒ ÙˆØ§Ù„Ø³ÙˆØ´ÙŠØ§Ù„ Ù…ÙŠØ¯ÙŠØ§."],
 ["Contract review: spotting risky clauses and giving written legal advice within 48 hours.", "Ù…Ø±Ø§Ø¬Ø¹Ø© Ø§Ù„Ø¹Ù‚ÙˆØ¯ ÙˆØªØ­Ø¯ÙŠØ¯ Ø§Ù„Ø¨Ù†ÙˆØ¯ Ø§Ù„Ø®Ø·Ø±Ø© ÙˆØªÙ‚Ø¯ÙŠÙ… Ù†ØµÙŠØ­Ø© Ù‚Ø§Ù†ÙˆÙ†ÙŠØ© Ù…ÙƒØªÙˆØ¨Ø© Ø®Ù„Ø§Ù„ 48 Ø³Ø§Ø¹Ø©."],
 ["A personalized home training plan with weekly check-ins and nutrition tips. No equipment needed.", "Ø®Ø·Ø© ØªØ¯Ø±ÙŠØ¨ Ù…Ù†Ø²Ù„ÙŠØ© Ù…Ø®ØµØµØ© Ø¨Ù…ØªØ§Ø¨Ø¹Ø© Ø£Ø³Ø¨ÙˆØ¹ÙŠØ© ÙˆÙ†ØµØ§Ø¦Ø­ ØªØºØ°ÙŠØ©. Ù…Ù† ØºÙŠØ± Ø£ÙŠ Ù…Ø¹Ø¯Ø§Øª."],
 ["Designs in your brand identity for social media pages, with two free revisions.", "ØªØµÙ…ÙŠÙ…Ø§Øª Ø¨Ù‡ÙˆÙŠØ© Ø¹Ù„Ø§Ù…ØªÙƒ Ø§Ù„ØªØ¬Ø§Ø±ÙŠØ© Ù„ØµÙØ­Ø§Øª Ø§Ù„Ø³ÙˆØ´ÙŠØ§Ù„ Ù…ÙŠØ¯ÙŠØ§ØŒ Ù…Ø¹ ØªØ¹Ø¯ÙŠÙ„ÙŠÙ† Ù…Ø¬Ø§Ù†ÙŠÙŠÙ†."],
 ["Full birthday party planning: decor, catering, games and coordination on the day.", "ØªØ®Ø·ÙŠØ· ÙƒØ§Ù…Ù„ Ù„Ø­ÙÙ„Ø© Ø¹ÙŠØ¯ Ø§Ù„Ù…ÙŠÙ„Ø§Ø¯: Ø§Ù„Ø¯ÙŠÙƒÙˆØ± ÙˆØ§Ù„Ø¶ÙŠØ§ÙØ© ÙˆØ§Ù„Ø£Ù„Ø¹Ø§Ø¨ ÙˆØ§Ù„ØªÙ†Ø³ÙŠÙ‚ ÙŠÙˆÙ… Ø§Ù„Ø­ÙÙ„Ø©."],
 ["Cakes designed to match your theme, made fresh with quality ingredients. Orders need 3 days notice.", "ØªÙˆØ±ØªØ§Øª Ù…ØµÙ…Ù…Ø© Ø¹Ù„Ù‰ Ø«ÙŠÙ…Ùƒ ÙˆÙ…ØµÙ†ÙˆØ¹Ø© Ø·Ø§Ø²Ø© Ø¨Ù…ÙƒÙˆÙ†Ø§Øª Ø¬ÙŠØ¯Ø©. Ø§Ù„Ø·Ù„Ø¨ Ù…Ø­ØªØ§Ø¬ Ø¥Ø®Ø·Ø§Ø± Ù‚Ø¨Ù„Ù‡Ø§ Ø¨Ù€ 3 Ø£ÙŠØ§Ù…."],
 ["Logo for a youth burger brand", "Ù„ÙˆØ¬Ùˆ Ù„Ø¨Ø±Ø§Ù†Ø¯ Ø¨Ø±Ø¬Ø± Ø´Ø¨Ø§Ø¨ÙŠ"],
 ["We are opening a burger place for young people. We need a bold logo with bright, crazy colors and a simple icon.", "Ù‡Ù†ÙØªØ­ Ù…ÙƒØ§Ù† Ø¨Ø±Ø¬Ø± Ù„Ù„Ø´Ø¨Ø§Ø¨ ÙˆÙ…Ø­ØªØ§Ø¬ÙŠÙ† Ù„ÙˆØ¬Ùˆ Ø¬Ø±ÙŠØ¡ Ø¨Ø£Ù„ÙˆØ§Ù† Ø²Ø§Ù‡ÙŠØ© ÙˆØ£ÙŠÙ‚ÙˆÙ†Ø© Ø¨Ø³ÙŠØ·Ø©."],
 ["Ù…Ø·Ù„ÙˆØ¨ Ù…Ø·Ø¨Ø® Ø®Ø´Ø¨ Ø¨Ù…Ù‚Ø§Ø³ 3Ã—3 Ù…ØªØ±", "Wooden kitchen wanted, 3Ã—3 meters"],
 ["Ù…Ø·Ø¨Ø® Ø¨ØªØµÙ…ÙŠÙ… Ø­Ø¯ÙŠØ« ÙˆÙ…Ù‚Ø§Ø¨Ø¶ Ù…Ø®ÙÙŠØ©ØŒ ÙˆØ§Ù„Ù…Ù‚Ø§Ø³Ø§Øª Ø¨Ø¹Ø¯ Ø§Ù„Ù…Ø¹Ø§ÙŠÙ†Ø© ÙÙŠ Ø§Ù„Ù…ÙƒØ§Ù†.", "A modern design with hidden handles, measured on site after inspection."],
 ["ØµÙØ­Ø© Ù‡Ø¨ÙˆØ· Ù„Ø¹ÙŠØ§Ø¯Ø© Ø£Ø³Ù†Ø§Ù†", "Landing page for a dental clinic"],
 ["ØµÙØ­Ø© ÙˆØ§Ø­Ø¯Ø© Ø¨Ø§Ù„Ø¹Ø±Ø¨ÙŠ ÙˆØ§Ù„Ø¥Ù†Ø¬Ù„ÙŠØ²ÙŠ ÙÙŠÙ‡Ø§ Ø­Ø¬Ø² Ù…ÙˆØ§Ø¹ÙŠØ¯ ÙˆØ§Ù„Ø£Ø³Ø¹Ø§Ø± ÙˆØ®Ø±ÙŠØ·Ø© Ø§Ù„Ù…ÙˆÙ‚Ø¹. Ø§Ù„Ù…Ø­ØªÙˆÙ‰ Ù‡ÙŠØªØ³Ù„Ù… Ø¬Ø§Ù‡Ø².", "A single page in Arabic and English with appointment booking, prices and a location map. Content will be provided."],
 ["Wedding photography, 4 hours", "ØªØµÙˆÙŠØ± ÙØ±Ø­ØŒ 4 Ø³Ø§Ø¹Ø§Øª"], ["Ceremony and family photos, 150 edited images.", "ØµÙˆØ± Ø§Ù„Ø­ÙÙ„ ÙˆØ§Ù„Ø¹Ø§Ø¦Ù„Ø©ØŒ 150 ØµÙˆØ±Ø© Ù…Ø¹Ø¯Ù‘Ù„Ø©."],
 ["Social media pack: 12 posts and 3 stories", "Ø¨Ø§Ù‚Ø© Ø³ÙˆØ´ÙŠØ§Ù„ Ù…ÙŠØ¯ÙŠØ§: 12 Ø¨ÙˆØ³Øª Ùˆ3 Ø³ØªÙˆØ±ÙŠ"], ["Posts for a bakery, brand colors attached.", "Ø¨ÙˆØ³ØªØ§Øª Ù„Ù…Ø®Ø¨Ø²ØŒ ÙˆØ£Ù„ÙˆØ§Ù† Ø§Ù„Ù‡ÙˆÙŠØ© Ù…Ø±ÙÙ‚Ø©."],
 ["Ø¥ØµÙ„Ø§Ø­ ØªØ³Ø±ÙŠØ¨ ÙÙŠ Ø§Ù„Ø­Ù…Ø§Ù…", "Bathroom leak repair"], ["ÙÙŠÙ‡ ØªØ³Ø±ÙŠØ¨ ØªØ­Øª Ø§Ù„Ø­ÙˆØ¶ ÙˆÙ…Ø­ØªØ§Ø¬ Ø²ÙŠØ§Ø±Ø© Ø®Ù„Ø§Ù„ 24 Ø³Ø§Ø¹Ø©.", "There is a leak under the sink and it needs a visit within 24 hours."]].forEach(([a, b]) => pair(a, b));

const ORDER_NEXT = { accept: "awaiting_payment", deliver: "delivered", confirm: "completed", cancel: "cancelled" };
// Everyone sees open, in progress or completed. "Disputed" is shown only to the admin, the client who posted and the hired talent: for anyone else it looks like "in progress".
const vstatus = (j) => { const u = getCur(); return j.status === "disputed" && !(u && (u.role === "admin" || u.email === j.client || u.email === j.acceptedBy)) ? "in_progress" : j.status; };
const jn = (j) => { const st = vstatus(j), hide = st !== j.status; return { ...j, status: st, ...(hide ? { dispute: undefined } : {}), n: proposals.filter((p) => p.job === j.id && p.status !== "withdrawn").length }; };
const canEditJob = (j, u) => (u.email === j.client && j.status === "open") || (u.role === "admin" && ["open", "completed", "cancelled"].includes(j.status));
const person = (email) => {
  const u = findUser(email); if (u) return u;
  const s = S.find((x) => x.by === email); if (s) return { email, name: s.n, na: s.na, role: "talent" };
  const j = jobs.find((x) => x.client === email); if (j) return { email, name: j.cn, role: "client" };
  const p = proposals.find((x) => x.by === email); return p ? { email, name: p.bn, role: "talent" } : null;
};
// ----- Bans: a banned talent's posts are "soft deleted": clients and visitors do not see them, the admin still does (marked hiddenByBan) -----
const isAdmin = () => getCur()?.role === "admin";
const shown = (s) => !isBanned(s.by) || isAdmin();
const mark = (s) => (isBanned(s.by) ? { ...s, hiddenByBan: true } : s);
const feedAll = () => [
  ...jobs.filter((j) => j.status !== "cancelled").map((j) => ({ kind: "need", id: j.id, at: j.at, title: j.title, text: j.desc, cat: j.cat, media: j.media || [], name: j.cn, by: j.client, min: j.min, max: j.max, status: vstatus(j), n: jn(j).n, edited: j.edited, rate: statsOf(j.client) })),
  ...S.filter(shown).map((x) => ({ hiddenByBan: isBanned(x.by), kind: "offer", lang: x.lang, id: x.id, at: x.at || 0, en: x.en, ar: x.ar, text: x.desc || "", cat: x.cat, media: x.media || [], name: x.n, na: x.na, by: x.by, price: x.price, views: x.views, edited: x.edited, rate: statsOf(x.by) })),
];
const rated = (ref, u) => !!u && reviews.some((r) => r.ref === ref && r.by === u.email);
const ORACLE_KEYS = { design: ["logo", "brand", "poster", "design", "flyer", "social media", "Ù„ÙˆØ¬Ùˆ", "Ù‡ÙˆÙŠØ©", "ØªØµÙ…ÙŠÙ…", "Ø¨ÙˆØ³ØªØ±", "Ø³ÙˆØ´ÙŠØ§Ù„", "Ø´Ø¹Ø§Ø±"], dev: ["website", "web ", "app", "landing", "react", "code", "Ù…ÙˆÙ‚Ø¹", "ØªØ·Ø¨ÙŠÙ‚", "Ø¨Ø±Ù…Ø¬Ø©", "ØµÙØ­Ø©"], wood: ["kitchen", "cabinet", "furniture", "wood", "carpent", "Ù…Ø·Ø¨Ø®", "Ù†Ø¬Ø§Ø±", "Ø®Ø´Ø¨", "Ø¯ÙˆÙ„Ø§Ø¨", "Ø§Ø«Ø§Ø«", "Ø£Ø«Ø§Ø«"], plumb: ["leak", "pipe", "plumb", "bathroom", "ØªØ³Ø±ÙŠØ¨", "Ø³Ø¨Ø§Ùƒ", "Ø­Ù…Ø§Ù…", "Ù…ÙˆØ§Ø³ÙŠØ±"], photo: ["photo", "shoot", "wedding", "camera", "ØªØµÙˆÙŠØ±", "ÙÙˆØªÙˆØ¬Ø±Ø§Ù", "ÙØ±Ø­", "ØµÙˆØ±"], law: ["contract", "lawyer", "legal", "court", "Ø¹Ù‚Ø¯", "Ù…Ø­Ø§Ù…ÙŠ", "Ù…Ø­Ø§Ù…Ù‰", "Ù‚Ø§Ù†ÙˆÙ†", "Ù‚Ø¶ÙŠØ©"], fit: ["training", "gym", "workout", "diet", "ØªÙ…Ø±ÙŠÙ†", "Ù„ÙŠØ§Ù‚Ø©", "Ù…Ø¯Ø±Ø¨", "Ø±Ø¬ÙŠÙ…"], event: ["event", "party", "birthday", "planner", "decor", "Ø­ÙÙ„Ø©", "Ø¹ÙŠØ¯ Ù…ÙŠÙ„Ø§Ø¯", "ØªÙ†Ø¸ÙŠÙ…", "Ù…Ù†Ø§Ø³Ø¨Ø©", "Ø¯ÙŠÙƒÙˆØ±"], cake: ["cake", "dessert", "cupcake", "bakery", "sweets", "ÙƒÙŠÙƒ", "ØªÙˆØ±ØªØ©", "ØªÙˆØ±ØªÙ‡", "Ø­Ù„ÙˆÙŠØ§Øª", "Ø¬Ø§ØªÙˆÙ‡"] };
// Smart match: the text is classified (keywords here; in production a language model returns the same structured result), and the ranking is always computed from real profile data.
function matchTalents(text) {
  const q = text.toLowerCase();
  const hits = Object.entries(ORACLE_KEYS).map(([cat, ws]) => [cat, ws.filter((w) => q.includes(w)).length]).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]);
  if (!hits.length) return wait({ unclear: true, cats: [], providers: [] }, 900);
  const cats = hits.slice(0, 2).map(([cat, n]) => ({ cat, score: n / hits[0][1] }));
  const urgent = /urgent|asap|rush|Ù…Ø³ØªØ¹Ø¬Ù„|Ø¨Ø³Ø±Ø¹Ø©/.test(q);
  const mb = q.match(/(\d[\d,.]*)\s*(egp|Ø¬Ù†ÙŠÙ‡|Ø¬\.Ù…|le\b)/), budget = mb ? +mb[1].replace(/[,.]/g, "") : null;
  const words = q.split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 3);
  const by = {};
  S.filter((x) => cats.some((c) => c.cat === x.cat) && !isBanned(x.by)).forEach((x) => (by[x.n] = by[x.n] || { n: x.n, na: x.na, by: x.by, services: [] }).services.push(x));
  const providers = Object.values(by).map((p) => {
    const ss = p.services.slice().sort((a, b) => a.price - b.price), avg = (k) => ss.reduce((a, x) => a + x[k], 0) / ss.length;
    const cs = Math.max(...ss.map((x) => cats.find((c) => c.cat === x.cat).score)), cat = ss.find((x) => cats.find((c) => c.cat === x.cat).score === cs).cat;
    const trust = Math.round(avg("trust")), rt = Math.round(avg("rt") * 10) / 10, jobsN = ss.reduce((a, x) => a + x.jobs, 0);
    const kw = ss.some((x) => words.some((w) => (x.en + x.ar).toLowerCase().includes(w))), fit = budget ? ss[0].price <= budget * 1.2 : null;
    const score = 0.45 * cs + 0.25 * (trust / 100) + 0.15 * (rt / 5) + 0.1 * Math.min(jobsN / 300, 1) + (kw ? 0.05 : 0) + (fit === null ? 0 : fit ? 0.1 : -0.1);
    const reasons = [["rMatch", cat]]; if (trust >= 85) reasons.push(["rTrust", trust]); if (rt >= 4.7) reasons.push(["rRating", rt]); if (jobsN >= 100) reasons.push(["rJobs", jobsN]); if (fit) reasons.push(["rBudget", 0]); if (kw) reasons.push(["rKeyword", 0]);
    return { name: p.n, na: p.na, by: p.by, trust, rt, jobs: jobsN, cat, services: ss, from: ss[0].price, reasons, score };
  }).sort((a, b) => b.score - a.score).slice(0, 5);
  return wait({ unclear: false, cats, urgent, budget, confidence: hits[0][1] >= 3 ? "high" : hits[0][1] === 2 ? "medium" : "low", providers }, 900);
}
const monthName = (d) => d.toLocaleString("en-GB", { month: "short" }) + " " + String(d.getFullYear()).slice(2);

const mock = {
  // Demo mode: every way to pay is "available" and the payment is simulated, there is no provider page
  paymentMethods: () => wait({ card: true, wallet: true, stripe: true, paypal: true, sandbox: true }),
  confirmPayment: () => wait({ status: "success" }),
  // ----- services (talent posts) -----
  services: (f) => { const q = (f.q || "").toLowerCase(); return wait(S.filter((s) => (!f.category || s.cat === f.category) && s.price <= (+f.maxPrice || 1e9) && s.trust >= (+f.minTrust || 0) && (!q || (s.en + s.ar).toLowerCase().includes(q))).filter(shown).map(mark)); },
  service: (id) => { const s = sv(+id); return s && !shown(s) ? fail("errPerm") : wait(s && mark(s)); },
  createService: (d) => { const u = getCur(); S.push({ id: nid(), cat: d.cat, en: d.en, ar: d.ar || d.en, price: +d.price, n: u.name, na: u.name, by: u.email, trust: 70, rt: 5, hue: Math.floor(rnd() * 360), jobs: 0, views: 0, desc: d.desc || "", media: d.media || [], at: Date.now(), lang: /[\u0600-\u06FF]/.test(d.en) ? "ar" : "en" }); return wait(); },
  updateService: (id, d) => { const u = getCur(), s = sv(+id); if (!s || !(u.role === "admin" || s.by === u.email)) return fail("errPerm"); Object.assign(s, { en: d.en, ar: d.ar || d.en, cat: d.cat, price: +d.price, desc: d.desc ?? s.desc, media: d.media ?? s.media, edited: true, lang: /[\u0600-\u06FF]/.test(d.en) ? "ar" : "en" }); return wait(); },
  deleteService: (id) => { const u = getCur(), i = S.findIndex((s) => s.id === id); if (i < 0 || !(u.role === "admin" || S[i].by === u.email)) return fail("errPerm"); gone[id] = S[i]; S.splice(i, 1); return wait(); },
  viewService: (id) => { const k = "viewed-" + id; if (sessionStorage.getItem(k)) return wait(); sessionStorage.setItem(k, 1); const s = sv(+id); if (s) s.views++; return wait(); },
  // ----- direct orders from a service post -----
  orders: () => { const u = getCur(); let l = orders; if (u?.role === "client") l = l.filter((o) => o.client === u.email); if (u?.role === "talent") l = l.filter((o) => sv(o.sid).by === u.email); return wait(l.map((o) => ({ ...withSvc(o), rated: rated("order:" + o.id, u) }))); },
  order: (id) => { const o = orders.find((x) => x.id == id); return wait({ ...withSvc(o), rated: rated("order:" + o.id, getCur()) }); },
  createOrder: (sid, brief) => { const u = getCur(); orders.unshift({ id: nid(), sid: +sid, status: "brief_sent", brief, client: u.email, cn: u.name, at: Date.now(), price: sv(+sid).price, paid: 0 }); return wait(); },
  orderAction: (id, a) => {
    const o = orders.find((x) => x.id == id);
    if (a === "dispute") { o.dsp = true; return wait(); }
    if (a === "cancel" && !["brief_sent", "awaiting_payment"].includes(o.status)) return fail("errPerm"); // no cancelling after payment
    if (a === "confirm" && o.paid < o.price) return fail("errBalance");
    o.status = ORDER_NEXT[a]; if (a === "deliver") o.hrs = 48; return wait();
  },
  // the first payment is a deposit of at least 25%; the client chooses how much to pay
  payOrder: (id, amount) => { const o = orders.find((x) => x.id == id), due = o.price - o.paid; amount = +amount; if (!(amount > 0) || amount > due) return fail("errAmount"); if (o.paid === 0 && amount < Math.ceil(o.price * MIN_DEPOSIT)) return fail("errDeposit"); o.paid += amount; if (o.status === "awaiting_payment") o.status = "in_escrow"; return wait(); },
  reviseOrder: (id, text) => { const o = orders.find((x) => x.id == id); o.status = "in_escrow"; o.hrs = undefined; o.revision = { text, at: Date.now(), n: (o.revision?.n || 0) + 1 }; return wait(); },
  chat: (key) => wait(chats[key] || []),
  send: (key, text) => { const u = getCur(); (chats[key] = chats[key] || []).push({ f: u.role, n: u.name, text, at: Date.now() }); return wait(); },
  // ----- jobs (client posts) and proposals -----
  jobs: (f = {}) => { const u = getCur(); let l = jobs; if (f.status) l = l.filter((j) => vstatus(j) === f.status); if (f.cat) l = l.filter((j) => j.cat === f.cat); if (f.q) l = l.filter((j) => (j.title + j.desc).toLowerCase().includes(f.q.toLowerCase()));
    if (f.mine && u) l = l.filter((j) => (u.role === "client" ? j.client === u.email : u.role === "talent" ? proposals.some((p) => p.job === j.id && p.by === u.email && p.status !== "withdrawn") || j.acceptedBy === u.email : true));
    return wait(l.slice().sort((a, b) => b.at - a.at).map(jn)); },
  job: (id) => { const u = getCur(), j = jobs.find((x) => x.id == id); if (!j) return fail("errPerm"); const all = proposals.filter((p) => p.job === j.id && p.status !== "withdrawn");
    const vis = !u ? [] : u.role === "admin" || u.email === j.client ? all : all.filter((p) => p.by === u.email);
    return wait({ ...jn(j), rated: rated("job:" + j.id, u), hiredName: j.acceptedBy ? person(j.acceptedBy)?.name : "", proposals: vis.sort((a, b) => a.price - b.price) }); },
  createJob: (d) => { const u = getCur(); jobs.push({ id: nid(), title: d.title, desc: d.desc, cat: d.cat, min: +d.min, max: +d.max, status: "open", client: u.email, cn: u.name, at: Date.now(), media: d.media || [] }); return wait(); },
  updateJob: (id, d) => { const u = getCur(), j = jobs.find((x) => x.id == id); if (!canEditJob(j, u)) return fail("errJobLocked"); Object.assign(j, { title: d.title, desc: d.desc, cat: d.cat, min: +d.min, max: +d.max, media: d.media ?? j.media, edited: true }); return wait(); },
  deleteJob: (id) => { const u = getCur(), j = jobs.find((x) => x.id == id); if (!j || !canEditJob(j, u)) return fail("errJobLocked"); jobs = jobs.filter((x) => x.id !== j.id); proposals = proposals.filter((p) => p.job !== j.id); return wait(); },
  sendProposal: (jobId, d) => { const u = getCur(), j = jobs.find((x) => x.id == jobId);
    if (u.tstatus !== "approved") return fail("errNotApproved"); if (j.status !== "open") return fail("errJobClosed");
    if (!(d.price >= j.min && d.price <= j.max)) return fail("errRange"); if (proposals.some((p) => p.job === j.id && p.by === u.email && p.status !== "withdrawn")) return fail("errHasProposal");
    const fee = commissionOf(+d.price);
    proposals.push({ id: nid(), job: j.id, by: u.email, bn: u.name, price: +d.price, days: +d.days, text: d.text, fee, net: +d.price - fee, status: "pending", at: Date.now() }); return wait(); },
  withdrawProposal: (id) => { const p = proposals.find((x) => x.id === id); if (p.status === "pending") p.status = "withdrawn"; return wait(); },
  myProposals: () => { const u = getCur(); return wait(proposals.filter((p) => p.by === u.email && p.status !== "withdrawn").sort((a, b) => b.at - a.at).map((p) => ({ ...p, jobData: jobs.find((j) => j.id === p.job) }))); },
  acceptProposal: (id) => { const p = proposals.find((x) => x.id === id), j = jobs.find((x) => x.id === p.job), u = getCur();
    if (u.email !== j.client) return fail("errPerm"); if (j.status !== "open") return fail("errJobClosed");
    proposals.filter((x) => x.job === j.id && x.id !== p.id && x.status === "pending").forEach((x) => (x.status = "rejected"));
    p.status = "accepted"; Object.assign(j, { status: "in_progress", price: p.price, acceptedBy: p.by, escrow: "none", paid: 0, delivered: false }); return wait(); },
  fundJob: (id, amount) => { const j = jobs.find((x) => x.id == id), due = j.price - (j.paid || 0); amount = +amount; if (!(amount > 0) || amount > due) return fail("errAmount");
    if (!j.paid && amount < Math.ceil(j.price * MIN_DEPOSIT)) return fail("errDeposit"); j.paid = (j.paid || 0) + amount; j.escrow = "held"; return wait(); },
  deliverJob: (id) => { const j = jobs.find((x) => x.id == id); j.delivered = true; return wait(); },
  reviseJob: (id, text) => { const j = jobs.find((x) => x.id == id); j.delivered = false; j.revision = { text, at: Date.now(), n: (j.revision?.n || 0) + 1 }; return wait(); },
  confirmJob: (id) => { const j = jobs.find((x) => x.id == id); if ((j.paid || 0) < j.price) return fail("errBalance"); j.status = "completed"; j.escrow = "released"; return wait(); },
  disputeJob: (id, reason) => { const u = getCur(), j = jobs.find((x) => x.id == id); j.status = "disputed"; j.dispute = { at: Date.now(), hold: Date.now() + HOLD_DAYS * D, by: u.role === "talent" ? "talent" : "client", reason }; return wait(); },
  resolveDispute: (id, decision) => { const j = jobs.find((x) => x.id == id); if (Date.now() < j.dispute.hold) return fail("errHold");
    j.status = decision === "refund" ? "cancelled" : "completed"; j.escrow = { release: "released", refund: "refunded", split: "split" }[decision]; return wait(); },
  // ----- ratings, profiles, timeline -----
  rate: (ref, d) => {
    const u = getCur(), [kind, id] = ref.split(":"); let client, talent;
    if (kind === "job") { const j = jobs.find((x) => x.id == id); if (!j || j.status !== "completed") return fail("errPerm"); client = j.client; talent = j.acceptedBy; }
    else { const o = orders.find((x) => x.id == id); if (!o || o.status !== "completed") return fail("errPerm"); client = o.client; talent = sv(o.sid).by; }
    if (u.email !== client && u.email !== talent) return fail("errPerm"); if (reviews.some((r) => r.ref === ref && r.by === u.email)) return fail("errRated");
    reviews.push({ id: nid(), about: u.email === client ? talent : client, by: u.email, bn: u.name, ref, rating: +d.rating, text: d.text || "", at: Date.now() }); return wait();
  },
  profileOf: (email) => {
    const user = person(email); if (!user || (isBanned(email) && !isAdmin() && getCur()?.email !== email)) return fail("errPerm");
    const posts = feedAll().filter((i) => i.by === email).sort((a, b) => b.at - a.at);
    const work = [
      ...jobs.filter((j) => j.status === "completed" && (j.client === email || j.acceptedBy === email)).map((j) => ({ ref: "job:" + j.id, title: j.title, other: person(j.client === email ? j.acceptedBy : j.client)?.name || "", at: j.at, review: reviews.find((r) => r.ref === "job:" + j.id && r.about === email) })),
      ...orders.filter((o) => o.status === "completed" && (o.client === email || sv(o.sid).by === email)).map((o) => ({ ref: "order:" + o.id, title: sv(o.sid).en, titleAr: sv(o.sid).ar, lang: sv(o.sid).lang, other: o.client === email ? sv(o.sid).n : o.cn, at: o.at, review: reviews.find((r) => r.ref === "order:" + o.id && r.about === email) })),
    ].sort((a, b) => b.at - a.at);
    return wait({ user, stats: statsOf(email), posts, work, reviews: reviews.filter((r) => r.about === email).sort((a, b) => b.at - a.at) });
  },
  translate: (text) => wait({ text: TR.get(text) || null }, 500),
  feed: (f = {}) => wait(feedAll().filter((i) => !f.kind || i.kind === f.kind).sort((a, b) => b.at - a.at)),
  reels: () => wait(REELS),
  earnings: () => { const u = getCur(); return wait([...orders, ...hist].filter((o) => sv(o.sid).by === u.email && ["completed", "delivered", "in_escrow"].includes(o.status)).sort((a, b) => b.at - a.at).map((o) => { const g = o.price || sv(o.sid).price, fee = commissionOf(g); return { id: o.id, at: o.at, sid: o.sid, gross: g, fee, net: g - fee, paid: o.status === "completed" }; })); },
  // ----- tickets: support, and conference chat (client + talent + admin) for disputes -----
  tickets: () => { const u = getCur(); return wait((u.role === "admin" ? tickets : tickets.filter((t) => t.by === u.email || t.participants?.includes(u.email))).slice().sort((a, b) => b.upd - a.upd)); },
  ticket: (id) => wait(tickets.find((t) => t.id == id)),
  createTicket: (d) => {
    const u = getCur(), n = Date.now(); let participants = [u.email];
    if (d.type === "conference") {
      const [kind, id] = (d.ref || "").split(":"), rec = kind === "job" ? jobs.find((x) => x.id == id) : orders.find((x) => x.id == id); if (!rec) return fail("needOrder");
      participants = kind === "job" ? [rec.client, rec.acceptedBy] : [rec.client, sv(rec.sid).by];
    }
    const t = { id: nid(), type: d.type, subject: d.subject, status: u.role === "admin" ? "in_progress" : "open", by: u.email, bn: u.name, ref: d.ref || null, participants, at: n, upd: n, msgs: [{ f: u.role, n: u.name, text: d.text, at: n }] }; tickets.push(t); return wait(t);
  },
  reply: (id, text) => { const u = getCur(), t = tickets.find((x) => x.id == id); if (t.status === "closed") return fail("tClosed"); t.msgs.push({ f: u.role, n: u.name, text, at: Date.now() }); t.upd = Date.now(); if (u.role === "admin" && t.status === "open") t.status = "in_progress"; return wait(); },
  setStatus: (id, st) => { const t = tickets.find((x) => x.id == id); if (t.status === "closed") return fail("tClosed"); t.status = st; t.upd = Date.now(); return wait(); },
  // ----- join requests (admin) -----
  applications: () => wait(apps.slice().sort((a, b) => b.at - a.at)),
  myApplication: () => wait(apps.filter((a) => a.email === getCur().email).pop() || null),
  submitApplication: (d) => { const u = getCur(); apps = apps.filter((a) => a.email !== u.email); apps.push({ ...d, id: nid(), email: u.email, status: "pending", at: Date.now() }); setTalentStatus(u.email, "pending"); return wait(); },
  reviewApplication: (id, status, reason) => { const a = apps.find((x) => x.id === id); a.status = status; a.reason = reason; setTalentStatus(a.email, status); return wait(); }, // the backend also emails the decision and the reason
  allOrders: () => wait(allOrders()),
  // ----- admin: talents with their numbers, ban / unban (demo data, the backend will do this later) -----
  adminTalents: () => {
    const m = new Map(); allUsers().filter((u) => u.role === "talent").forEach((u) => m.set(u.email, { email: u.email, name: u.name }));
    S.forEach((s) => m.has(s.by) || m.set(s.by, { email: s.by, name: s.n, na: s.na })); proposals.forEach((p) => m.has(p.by) || m.set(p.by, { email: p.by, name: p.bn }));
    const all = [...orders, ...hist];
    const rows = [...m.values()].map((p) => {
      const svc = S.filter((s) => s.by === p.email), mine = all.filter((o) => sv(o.sid)?.by === p.email), hired = jobs.filter((j) => j.acceptedBy === p.email);
      const done = mine.filter((o) => o.status === "completed"), doneJ = hired.filter((j) => j.status === "completed"), st = statsOf(p.email);
      return { ...p, services: svc.length, orders: mine.length, completed: done.length + doneJ.length, proposals: proposals.filter((x) => x.by === p.email).length, rating: st.avg, reviews: st.count,
        earned: done.reduce((a, o) => a + (o.price || sv(o.sid).price), 0) + doneJ.reduce((a, j) => a + j.price, 0), trust: svc.length ? Math.round(svc.reduce((a, s) => a + s.trust, 0) / svc.length) : 0, ban: banOf(p.email) };
    });
    return wait(rows.sort((a, b) => (b.ban ? 1 : 0) - (a.ban ? 1 : 0) || b.orders - a.orders));
  },
  banUser: (email, d) => { if (!isAdmin()) return fail("errPerm"); if (findUser(email)?.role === "admin") return fail("errPerm"); if (!d.reason || d.reason.trim().length < 5) return fail("needReason"); setBan(email, d.reason.trim(), +d.days || 0); return wait(); }, // days: 0 = permanent
  unbanUser: (email) => { if (!isAdmin()) return fail("errPerm"); clearBan(email); return wait(); },
  // all users: role change, e-mail, delete (demo data)
  adminUsers: () => wait(allUsers().map((u) => ({ email: u.email, name: u.name, na: u.name, role: u.role, tstatus: u.tstatus, joined: Date.now() - 20 * D, city: u.city || "", avatar: u.avatar, services: S.filter((s) => s.by === u.email).length, orders: 0, ban: banOf(u.email), me: u.email === getCur()?.email }))),
  setUserRole: (email, role) => { if (!isAdmin() || email === getCur()?.email) return fail("errPerm"); setUserRoleLocal(email, role); return wait({ role }); },
  emailUser: (email, d) => { if (!isAdmin()) return fail("errPerm"); if (!d.subject || d.subject.trim().length < 3) return fail("needSubject"); if (!d.message || d.message.trim().length < 5) return fail("needMessage"); return wait(); },
  deleteUser: (email) => { if (!isAdmin() || findUser(email)?.role === "admin") return fail("errPerm"); removeUserLocal(email); return wait(); },
  stats: (r) => {
    const all = [...orders, ...hist], now = Date.now(), day0 = new Date().setHours(0, 0, 0, 0);
    const days = { today: 1, week: 7, month: 30, year: 365, all: 1e5 }[r], from = r === "today" ? day0 : now - days * D, span = now - from;
    const inR = all.filter((o) => o.at >= from), prev = all.filter((o) => o.at < from && o.at >= from - span);
    const by = {}; inR.forEach((o) => (by[o.status] = (by[o.status] || 0) + 1));
    const hourly = r === "today", daily = r === "week" || r === "month", nb = hourly ? 24 : daily ? days : 12, unit = hourly ? 36e5 : daily ? D : 30 * D, base = hourly ? day0 : daily ? from : now - 12 * unit;
    const series = Array(nb).fill(0); all.forEach((o) => { const i = Math.floor((o.at - base) / unit); if (i >= 0 && i < nb) series[i]++; });
    const labels = series.map((_, i) => { const d = new Date(base + i * unit); return hourly ? String(i).padStart(2, "0") + ":00" : daily ? `${d.getDate()}/${d.getMonth() + 1}` : monthName(d); });
    const revenue = inR.filter((o) => o.status === "completed").reduce((a, o) => a + commissionOf(o.price || sv(o.sid).price), 0);
    return wait({ total: inR.length, prev: prev.length, by, series, labels, revenue, banned: bannedCount(), pendingApps: apps.filter((a) => a.status === "pending").length, openTickets: tickets.filter((t) => t.status !== "closed").length });
  },
  matchTalents: (text) => matchTalents(text),
};
// ===== Real backend (talks to /api/v1/web) =====
// The backend shapes its answers for these pages, so most calls only pass the request through.
// Empty filters ("", "all") are not sent, so the backend never filters by them.
const q = (f = {}) => Object.fromEntries(Object.entries(f).filter(([, v]) => v !== undefined && v !== null && v !== "" && v !== "all"));
const get = (url, params) => web.get(url, params ? { params: q(params) } : undefined).then(un);

// When the payment provider needs the browser (card page), the person is sent there and the promise never ends: the page is gone.
const pay = (body) => web.post("/payments/checkout", body).then((r) => {
  const out = un(r);
  if (out && !out.paid && out.url) {
    // Remember what was being paid, so the "payment result" page can check it and send the person back to the right place
    try { localStorage.setItem("sk_pay_pid", out.paymentId); localStorage.setItem("sk_pay_next", body.jobId ? `/jobs/${body.jobId}` : "/orders"); } catch { /* private mode */ }
    window.location.href = out.url; return new Promise(() => {});
  }
  return out;
});

// Files picked in a form are sent as data URLs (the backend checks them again and stores them)
const fileData = async (f) => ({ name: f.name, url: await readFile(f) });

const real = {
  // Which ways to pay this server really has (from its keys), and the check after the person comes back from the provider's page
  paymentMethods: () => web.get("/config").then((r) => un(r)?.payments || {}).catch(() => ({})),
  confirmPayment: (paymentId, extra = {}) => web.post("/payments/confirm", { paymentId, ...extra }).then(un),
  services: (f) => get("/services", f), service: (id) => get(`/services/${id}`),
  createService: (d) => web.post("/services", d), updateService: (id, d) => web.patch(`/services/${id}`, d), deleteService: (id) => web.delete(`/services/${id}`), viewService: (id) => web.post(`/services/${id}/view`),
  orders: () => get("/orders"), order: (id) => get(`/orders/${id}`), createOrder: (sid, brief) => web.post("/orders", { service: sid, brief }),
  orderAction: (id, a) => web.patch(`/orders/${id}/${a}`, {}), payOrder: (id, amount, how = {}) => pay({ orderId: id, amount, ...how }), reviseOrder: (id, text) => web.post(`/orders/${id}/revise`, { text }),
  chat: (key) => get(`/threads/${key}/messages`), send: (key, text) => web.post(`/threads/${key}/messages`, { text }),
  jobs: (f) => get("/jobs", f), job: (id) => get(`/jobs/${id}`), createJob: (d) => web.post("/jobs", d), updateJob: (id, d) => web.patch(`/jobs/${id}`, d), deleteJob: (id) => web.delete(`/jobs/${id}`),
  sendProposal: (id, d) => web.post(`/jobs/${id}/proposals`, d), withdrawProposal: (id) => web.patch(`/proposals/${id}/withdraw`), myProposals: () => get("/proposals/mine"), acceptProposal: (id) => web.post(`/proposals/${id}/accept`),
  fundJob: (id, amount, how = {}) => pay({ jobId: id, amount, ...how }), deliverJob: (id) => web.post(`/jobs/${id}/deliver`), reviseJob: (id, text) => web.post(`/jobs/${id}/revise`, { text }), confirmJob: (id) => web.post(`/jobs/${id}/confirm`),
  disputeJob: (id, reason) => web.post(`/jobs/${id}/dispute`, { reason }), resolveDispute: (id, decision) => web.post(`/admin/jobs/${id}/resolve`, { decision }),
  rate: (ref, d) => web.post("/reviews", { ref, ...d }), profileOf: (email) => get(`/users/${encodeURIComponent(email)}/profile`), translate: (text) => web.post("/translate", { text }).then(un),
  feed: (f) => get("/feed", f),
  // The gallery reads each reel as [id, title (en), title (ar), likes, video url] and the service it belongs to
  reels: () => get("/reels").then((list) => list.map((r) => Object.assign([r.id, r.en, r.ar, r.likes || 0, r.url], { service: r.service }))), earnings: () => get("/earnings"),
  tickets: () => get("/tickets"), ticket: (id) => get(`/tickets/${id}`), createTicket: (d) => web.post("/tickets", d).then(un), reply: (id, text) => web.post(`/tickets/${id}/messages`, { text }), setStatus: (id, status) => web.patch(`/admin/tickets/${id}/status`, { status }),
  applications: () => get("/admin/talent-applications"), myApplication: () => get("/talent-applications/mine"),
  submitApplication: async (d) => {
    const { files, selfie, extra, ...rest } = d;
    return web.post("/talent-applications", { ...rest, selfie: await fileData(files.selfie), extra: await Promise.all((files.extra || []).map(fileData)) });
  },
  reviewApplication: (id, status, reason) => web.patch(`/admin/talent-applications/${id}`, { status, reason }),
  categories: () => get("/categories"), createCategory: (d) => web.post("/admin/categories", d).then(un), deleteCategory: (k) => web.delete(`/admin/categories/${k}`),
  adminTalents: () => get("/admin/talents"), adminUsers: () => get("/admin/users"), setUserRole: (email, role) => web.patch(`/admin/users/${encodeURIComponent(email)}/role`, { role }), emailUser: (email, d) => web.post(`/admin/users/${encodeURIComponent(email)}/email`, d), deleteUser: (email) => web.delete(`/admin/users/${encodeURIComponent(email)}`), banUser: (email, d) => web.post(`/admin/users/${encodeURIComponent(email)}/ban`, d), unbanUser: (email) => web.delete(`/admin/users/${encodeURIComponent(email)}/ban`),
  allOrders: () => get("/admin/orders"), resolveOrderDispute: (id, decision) => web.post(`/admin/orders/${id}/resolve`, { decision }), stats: (r) => get("/admin/stats", { range: r }), matchTalents: (text) => web.post("/match", { text }).then(un),
};
export const api = tracked(USE_MOCK ? mock : real);

