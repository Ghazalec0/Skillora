export const LS = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage blocked */ } },
};
export const EM = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
// The same rule the backend enforces: 8-26 characters, upper + lower case, a number and one of @ # $ ! % * ? &

export const strength = (p) => (p.length >= 8) + (/[a-z]/.test(p) && /[A-Z]/.test(p)) + /\d/.test(p) + (p.length >= 12 || /[^\w]/.test(p));
const DEMO = import.meta.env.VITE_USE_MOCK !== "false"; // demo mode keeps the old, simpler rule so the demo accounts still work
export const pwOk = (p) => (DEMO ? p.length >= 8 && strength(p) >= 3 : /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@#$!%*?&])[A-Za-z\d@#$!%*?&]{8,26}$/.test(p));
export const IDX = { brief_sent: 0, accepted: 1, awaiting_payment: 1, in_escrow: 2, delivered: 3, completed: 4 };
export const FEE = 0.1; // administrative fee on refunds. In production the admin sets this value.
export const PHONE = /^01[0125]\d{8}$/;
export const nameOk = (n) => n.trim().split(/\s+/).length >= 4;
// Egyptian national ID: 14 digits, first digit 2 (1900s) or 3 (2000s), then YYMMDD must be a real date
export const nidOk = (n) => {
  if (!/^[23]\d{13}$/.test(n)) return false;
  const y = (n[0] === "2" ? 1900 : 2000) + +n.slice(1, 3), m = +n.slice(3, 5), d = +n.slice(5, 7), dt = new Date(y, m - 1, d);
  return dt.getFullYear() === y && dt.getMonth() === m - 1 && dt.getDate() === d;
};
export const fileOk = (f, mb) => !!f && /^image\/(jpeg|png|webp)$/.test(f.type) && f.size <= mb * 1024 * 1024;
// Real ids are long database ids: the pages show only the last 6 characters
export const shortId = (id) => (String(id).length > 8 ? String(id).slice(-6).toUpperCase() : id);
// Photos are resized (longest side 1280px) and saved as JPEG before they are sent: a phone photo of 5MB becomes ~200KB,
// so publishing is fast and does not depend on a big upload (GIFs and browsers without createImageBitmap keep the original)
export const compressImage = async (f, max = 1280, quality = 0.82, square = false) => {
  if (!/^image\/(jpeg|png|webp)$/.test(f.type) || typeof createImageBitmap !== "function") return readFile(f);
  try {
    const bmp = await createImageBitmap(f, { imageOrientation: "from-image" });
    // square = true: the middle square of the photo (a profile picture is round, so a tall or wide photo must not be squeezed)
    const side = Math.min(bmp.width, bmp.height), sx = square ? (bmp.width - side) / 2 : 0, sy = square ? (bmp.height - side) / 2 : 0, sw = square ? side : bmp.width, sh = square ? side : bmp.height;
    const k = Math.min(1, max / Math.max(sw, sh)), c = document.createElement("canvas");
    c.width = Math.round(sw * k); c.height = Math.round(sh * k);
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, sx, sy, sw, sh, 0, 0, c.width, c.height);
    const out = c.toDataURL("image/jpeg", quality);
    return out && out.length < f.size * 1.4 ? out : readFile(f);
  } catch { return readFile(f); }
};
export const readFile = (f) => new Promise((r) => { const x = new FileReader(); x.onload = () => r(x.result); x.readAsDataURL(f); });
// Dates are stored in UTC and always shown in Cairo time
export const fdate = (d, ar) => new Date(d).toLocaleString(ar ? "ar-EG" : "en-GB", { timeZone: "Africa/Cairo", dateStyle: "medium", timeStyle: "short" });

export const HOLD_DAYS = 7; // when a job is disputed, the escrow keeps the money for this many days

export const MIN_DEPOSIT = 0.25; // the client pays at least 25% of the agreed price as a deposit
// Platform commission tiers (by the agreed price)
export const TIERS = [{ k: "tierSmall", pct: 0.2 }, { k: "tierSpecial", pct: 0.15 }, { k: "tierBig", pct: 0.1 }];
export const tierOf = (p) => (p < 1000 ? TIERS[0] : p < 5000 ? TIERS[1] : TIERS[2]);
export const commissionOf = (p) => Math.round(p * tierOf(p).pct);
// Example transfer fees by payout method. In production the admin sets these.
export const PAYOUT = [{ k: "mWallet", pct: 0.01, fixed: 0 }, { k: "mInstapay", pct: 0.005, fixed: 0 }, { k: "mBank", pct: 0, fixed: 10 }];
export const payoutFee = (m, amount) => Math.round(amount * m.pct + m.fixed);
export const SUPPORT_WHATSAPP = import.meta.env.VITE_SUPPORT_WHATSAPP || "201000000000";
export const isArabic = (s) => /[\u0600-\u06FF]/.test(s || "");
// The picture shown before a video plays: a cover link stored after #poster= in the video url,
// otherwise the same file name with .jpg (the seed ships one for every local video)
export const posterOf = (url) => {
  if (!url) return undefined;
  const i = url.indexOf("#poster=");
  if (i > -1) return decodeURIComponent(url.slice(i + 8).split("&audio=")[0]);
  return url.replace(/\.mp4(\?.*)?$/i, ".jpg");
};
export const audioOf = (url) => { const i = (url || '').indexOf('&audio='); return i > -1 ? decodeURIComponent(url.slice(i + 7)) : undefined; };

