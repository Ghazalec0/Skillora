import http, { web, setAccessToken, getAccessToken, refreshAccessToken } from "./http";
import { socialConfig, googleAccessToken, facebookAccessToken, prepareSocial } from "./social";
import { LS } from "../utils";
import { tracked } from "./bus";

export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== "false";
const wait = (v) => new Promise((r) => setTimeout(() => r(v), 250));
const fail = (k) => wait().then(() => { throw new Error(k); });

// DEMO ONLY: users live in localStorage with plain passwords. The real backend stores bcrypt hashes and sets an HttpOnly cookie.
let users = LS.get("sk_users2", null) || [
  { name: "Demo User", email: "demo@skillora.com", pw: "Demo1234", role: "client", ok: 1 },
  { name: "Mona Adel", email: "talent@skillora.com", pw: "Demo1234", role: "talent", ok: 1, tstatus: "approved", bio: "Brand designer helping food and lifestyle brands look unforgettable.", city: "Cairo" },
  { name: "Admin", email: "admin@skillora.com", pw: "Demo1234", role: "admin", ok: 1 },
];
// Two demo talents that are already banned, so the ban screens can be tried: banned@skillora.com (3 more days) and permaban@skillora.com (permanent). Password Demo1234.
[{ name: "Tarek Ibrahim", email: "banned@skillora.com", pw: "Demo1234", role: "talent", ok: 1, tstatus: "approved", workType: "site", city: "Cairo" },
 { name: "Yara Sherif", email: "permaban@skillora.com", pw: "Demo1234", role: "talent", ok: 1, tstatus: "approved", workType: "digital", city: "Giza" }]
  .forEach((d) => { if (!users.some((x) => x.email === d.email)) users.push(d); });

// ===== Bans (DEMO DATA: the backend will own this later) =====
// bans[email] = { reason, at, until }   until = null means a permanent ban. A timed ban opens by itself when "until" passes.
const DAY = 864e5;
let bans = LS.get("sk_bans", null) || {
  "banned@skillora.com": { reason: "تكرار الغياب عن زيارات مؤكدة مع العملاء وشكاوى من ٣ عملاء.", at: Date.now() - 4 * DAY, until: Date.now() + 3 * DAY },
  "permaban@skillora.com": { reason: "Sharing contact details to take deals outside the platform.", at: Date.now() - 20 * DAY, until: null },
};
const saveBans = () => LS.set("sk_bans", bans);
export const banOf = (email) => {
  const b = bans[email]; if (!b) return null;
  if (b.until && Date.now() >= b.until) { delete bans[email]; saveBans(); return null; } // time is over: the account opens again
  return { reason: b.reason, at: b.at, until: b.until, permanent: !b.until };
};
export const isBanned = (email) => !!banOf(email);
export const bannedCount = () => Object.keys(bans).filter(banOf).length;
export const setBan = (email, reason, days) => { bans[email] = { reason, at: Date.now(), until: days ? Date.now() + days * DAY : null }; saveBans(); };
export const clearBan = (email) => { delete bans[email]; saveBans(); };
export const allUsers = () => users.map(pub);
let cur = null; // current user (mock session)
export const getCur = () => cur;
export const setUserRoleLocal = (email, role) => { const u = users.find((x) => x.email === email); if (u) { u.role = role; if (role === "talent") u.tstatus = "approved"; save(); } };
export const removeUserLocal = (email) => { users = users.filter((x) => x.email !== email); save(); };
export const setTalentStatus = (email, st) => { const u = users.find((x) => x.email === email); if (u) { u.tstatus = st; save(); } };
const save = () => LS.set("sk_users2", users);
const pub = (u) => ({ name: u.name, email: u.email, role: u.role, bio: u.bio, city: u.city, area: u.area, workType: u.workType, avatar: u.avatar, tstatus: u.role === "talent" ? u.tstatus || "none" : undefined });
export const findUser = (email) => { const u = users.find((x) => x.email === email); return u ? pub(u) : null; };
let fails = 0, lock = 0, tries = 0;

const mock = {
  // Demo mode has no Google / Facebook: the page shows the demo notice
  prepareSocial: async () => {}, socialProviders: async () => ({ google: true, facebook: true }), social: async () => { throw new Error("socialD"); },
  me: () => { const c = LS.get("sk_user", null), u = c && users.find((x) => x.email === c.email); if (u && isBanned(u.email)) { LS.set("sk_user", null); cur = null; return wait(null); } cur = u ? pub(u) : null; return wait(cur); },
  login: async (email, pw, rm) => {
    if (Date.now() < lock) return fail("errLock");
    const u = users.find((x) => x.email === email.trim().toLowerCase() && x.pw === pw);
    if (!u) { if (++fails >= 5) { lock = Date.now() + 30000; fails = 0; return fail("errLock"); } return fail("errCred"); }
    fails = 0;
    const ban = banOf(u.email); if (ban) return wait({ banned: ban }); // reason + duration are shown on the login page
    if (!u.ok) return wait({ needVerify: true, email: u.email });
    cur = pub(u); if (rm) LS.set("sk_user", cur);
    return wait({ user: cur });
  },
  register: (d) => {
    const e = d.email.trim().toLowerCase();
    if (users.some((x) => x.email === e)) return fail("errExists");
    users.push({ ...d, email: e, ok: 0 }); save(); return wait();
  },
  verify: (email, code) => {
    if (tries >= 3) return fail("errTries");
    if (code !== "123456") { tries++; return fail("errCode"); }
    tries = 0; const u = users.find((x) => x.email === email); u.ok = 1; save(); cur = pub(u); LS.set("sk_user", cur); return wait(cur);
  },
  logout: () => { cur = null; LS.set("sk_user", null); return wait(); },
  changePassword: (oldPw, newPw) => { const u = users.find((x) => x.email === cur.email); if (u.pw !== oldPw) return fail("errOldPw"); u.pw = newPw; save(); return wait(); },
  forgot: () => wait(),
  reset: (email, code, pw) => {
    if (code !== "123456") return fail("errCode");
    const u = users.find((x) => x.email === email.trim().toLowerCase()); if (u) { u.pw = pw; save(); } return wait();
  },
  saveProfile: (p) => { const u = users.find((x) => x.email === cur.email); Object.assign(u, p); save(); cur = pub(u); LS.set("sk_user", cur); return wait(cur); },
};

// ===== Real backend (talks to /api/v1) =====
// The website calls a provider "talent"; the backend calls it "provider". Only the register call has to translate that.
const status = (e) => e.response?.status;
const me = () => web.get("/me").then((r) => r.data.data);

const real = {
  // After a reload there is no access token in memory: the refresh cookie gives a new one, if the session is still alive
  me: async () => {
    try { if (!getAccessToken()) await refreshAccessToken(); } catch { return null; }
    try { return await me(); } catch (e) { if ([401, 403].includes(status(e))) return null; throw e; }
  },
  login: async (email, pw) => {
    try {
      const r = await http.post("/auth/login", { email: email.trim().toLowerCase(), password: pw });
      setAccessToken(r.data.data.accessToken);
      return { user: await me() };
    } catch (e) {
      if (e.code === "ACCOUNT_BANNED") return { banned: e.response.data.ban }; // reason + duration are shown on the login page
      if (e.message === "errBusy") throw e;
      if ([409, 429].includes(status(e))) throw new Error("errLock");
      if ([400, 401].includes(status(e))) throw new Error("errCred");
      throw e;
    }
  },
  register: async (d) => {
    try {
      await http.post("/auth/register/send-otp", { name: d.name, email: d.email.trim().toLowerCase(), password: d.pw, role: d.role === "talent" ? "provider" : "client", ...(d.workType ? { workType: d.workType } : {}) });
    } catch (e) { if (status(e) === 409 && /exist/i.test(e.message)) throw new Error("errExists"); throw e; }
  },
  verify: async (email, otp) => {
    try {
      const r = await http.post("/auth/register/verify-otp", { email, otp });
      setAccessToken(r.data.data.accessToken);
      return await me();
    } catch (e) { if (status(e) === 400) throw new Error("errCode"); throw e; }
  },
  // Google / Facebook: the provider window opens, the backend checks the token and signs the person in (or creates the account)
  prepareSocial,
  // Only the providers that have an id on the server get a button, so no "not set up yet" message is ever shown
  socialProviders: async () => { const c = await socialConfig(); return { google: !!c.googleClientId, facebook: !!c.facebookAppId }; },
  social: async (provider) => {
    const cfg = await socialConfig();
    const id = provider === "google" ? cfg.googleClientId : cfg.facebookAppId;
    if (!id) throw new Error("errSocialOff");
    const token = provider === "google" ? await googleAccessToken(id) : await facebookAccessToken(id);
    try {
      const r = await http.post(`/auth/${provider}login`, { accessToken: token });
      setAccessToken(r.data.data.accessToken);
      return { user: await me() };
    } catch (e) {
      if (e.code === "ACCOUNT_BANNED") return { banned: e.response.data.ban };
      throw e;
    }
  },
  logout: async () => { try { await http.post("/auth/logout"); } catch { /* the session is gone either way */ } setAccessToken(null); },
  // The backend closes every session after a password change, so the person signs in again with the new password
  changePassword: async (currentPassword, newPassword) => {
    try { await http.post("/auth/change-password", { currentPassword, newPassword }); }
    catch (e) { if (status(e) === 401) throw new Error("errOldPw"); throw e; }
    setAccessToken(null); window.dispatchEvent(new Event("sk:session-ended"));
  },
  forgot: (email) => http.post("/auth/forgotpassword/resend-otp", { email: email.trim().toLowerCase() }).then(() => undefined),
  reset: async (email, otp, newPassword) => {
    try {
      const r = await http.post("/auth/forgotpassword/verify-otp", { email: email.trim().toLowerCase(), otp, newPassword });
      // The backend signs the person in after a reset; the website asks for a normal login instead, so that session is closed
      setAccessToken(r.data.data.accessToken); await real.logout();
    } catch (e) { if (status(e) === 400) throw new Error("errCode"); throw e; }
  },
  // The talent status is set by the server (when the request is sent and when the admin decides), never by the browser:
  // it is not sent, and when it was the only change the current user is simply reloaded.
  saveProfile: (p) => { const { tstatus, ...rest } = p; return Object.keys(rest).length ? web.patch("/users/me", rest).then((r) => r.data.data) : me(); },
};
export const auth = tracked(USE_MOCK ? mock : real);
