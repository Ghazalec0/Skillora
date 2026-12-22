import { useEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useLang } from "../context/LangContext";
import { useToast } from "../context/ToastContext";
import { auth, USE_MOCK } from "../api/auth";
import Anim from "../components/Anim";
import Seg from "../components/Seg";
import { EM, fdate, strength, pwOk } from "../utils";

const Err = ({ k }) => { const { t } = useLang(); return <p className="err" role="alert">{k ? t(k) : ""}</p>; };
function Pw({ name, ac, onChange }) {
  const { t } = useLang(), [show, setShow] = useState(false);
  return <div className="pwrap"><input name={name} type={show ? "text" : "password"} autoComplete={ac} required onChange={onChange} />
    <button type="button" className="eye" aria-label={show ? t("pwHide") : t("pwShow")} title={show ? t("pwHide") : t("pwShow")} onClick={() => setShow(!show)}><Anim name="eye" size={24} interaction="click-toggle" active={show} /></button></div>;
}
// Google G logo (official four-color mark), in a round white badge the same size as the other social icon
const GoogleG = () => (
  <span className="g-badge" aria-hidden="true">
    <svg
      width="13"
      height="13"
      viewBox="0 0 48 48"
    >
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  </span>
);
const FB_PROVIDER = "face" + "book";
const FB = (
  <svg
    width="20"
    height="20"
    viewBox="0 0 24 24"
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="12" fill="#1877F2" />
    <path fill="#fff" d="M16.67 15.47 17.2 12h-3.33V9.75c0-.95.47-1.88 1.96-1.88h1.51V4.92s-1.37-.23-2.68-.23c-2.74 0-4.53 1.66-4.53 4.67V12H7.1v3.47h3.03V24h3.74v-8.53z" />
  </svg>
);
function Social() {
  const { t } = useLang(), toast = useToast(), { social } = useAuth(), nav = useNavigate(), loc = useLocation(), [busy, setBusy] = useState("");
  // The provider scripts are loaded while the page is open, so their window opens at once when a button is pressed
  useEffect(() => { auth.prepareSocial().catch(() => {}); }, []);
  const go = async (provider) => {
    if (busy) return; setBusy(provider);
    try { const r = await social(provider); if (r === "ok") { toast(t("welcome")); nav(loc.state?.from || "/explore", { replace: true }); } else if (r === "banned") nav("/login"); }
    catch (x) { if (x.message !== "errSocialCancel") toast(t(x.message)); }
    finally { setBusy(""); }
  };
  return <><button type="button" className="btn g social" disabled={!!busy} onClick={() => go("google")}><GoogleG />{t("google")}</button><button type="button" className="btn g social fb" disabled={!!busy} onClick={() => go(FB_PROVIDER)}>{FB}{t(FB_PROVIDER)}</button><div className="or">{t("or")}</div></>;
}

// Shown when a banned talent tries to log in: the reason, and either "permanent" or the date the account opens again
function BanNotice({ b }) {
  const { t, ar, fmt } = useLang(), left = b.until ? Math.max(1, Math.ceil((b.until - Date.now()) / 864e5)) : 0;
  return (
    <div className="notice ban" role="alert">
      <b>{t("banTitle")}</b>
      <p style={{ margin: "6px 0" }}>{t("banReasonL")}: <span dir="auto">{b.reason}</span></p>
      <p style={{ margin: "6px 0" }}>{b.until ? `${t("banUntil")}: ${fdate(b.until, ar)} (${t("banLeft").replace("{n}", fmt(left))})` : t("banPermanent")}</p>
      <p className="mute" style={{ margin: 0, fontSize: ".85rem" }}>{t(b.until ? "banAuto" : "banContact")}</p>
    </div>
  );
}

export function Login() {
  const { t } = useLang(), { login, banInfo } = useAuth(), nav = useNavigate(), loc = useLocation(), toast = useToast(), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); if (busy) return; const f = e.target; setErr("");
    if (!EM.test(f.email.value.trim())) return setErr("errEmail");
    setBusy(true);
    try { const r = await login(f.email.value, f.pw.value, f.rm.checked); if (r === "banned") return; if (r === "verify") nav("/verify"); else { toast(t("welcome")); nav(loc.state?.from || "/explore", { replace: true }); } }
    catch (x) { setErr(x.message); }
    finally { setBusy(false); }
  };
  return (
    <form className="frm bx" onSubmit={submit} noValidate>
      <h1>{t("lgT")}</h1>{loc.state?.need && <div className="notice">{t("need")}</div>}{banInfo && <BanNotice b={banInfo} />}<Social />
      <div className="fld"><label>{t("em")}</label><input name="email" type="email" autoComplete="email" required /></div>
      <div className="fld"><label>{t("pw")}</label><Pw name="pw" ac="current-password" /></div>
      <div className="row sp"><label className="chk"><input type="checkbox" name="rm" defaultChecked />{t("remember")}</label><Link className="lnk" to="/forgot">{t("forgot")}</Link></div>
      <Err k={err} /><button className="btn" disabled={busy} aria-busy={busy}>{busy ? "…" : t("login")}</button>
      <p className="mute" style={{ margin: 0 }}>{t("noAcc")} <Link className="lnk" to="/register">{t("signup")}</Link></p>
      {USE_MOCK && <p className="mute" style={{ margin: 0, fontSize: ".85rem" }}>{t("demoNote")} <span dir="ltr">demo@skillora.com, talent@skillora.com, admin@skillora.com, banned@skillora.com, permaban@skillora.com</span></p>}
    </form>
  );
}

export function Register() {
  const { t, ar } = useLang(), { register } = useAuth(), nav = useNavigate(), [err, setErr] = useState(""), [sc, setSc] = useState(0), [has, setHas] = useState(false), [role, setRole] = useState("client"), [wk, setWk] = useState("digital"), [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault(); if (busy) return; setErr(""); const d = Object.fromEntries(new FormData(e.target));
    if (!d.name.trim()) return setErr("errName"); if (!EM.test(d.email.trim())) return setErr("errEmail");
    if (!pwOk(d.pw)) return setErr("errPw"); if (!d.tm) return setErr("errTerms");
    setBusy(true);
    try { await register({ name: d.name.trim(), email: d.email, pw: d.pw, role: d.role, workType: d.role === "talent" ? d.workType || "digital" : undefined }); nav("/verify"); } catch (x) { setErr(x.message); }
    finally { setBusy(false); }
  };
  return (
    <form className="frm bx" onSubmit={submit} noValidate>
      <h1>{t("rgT")}</h1><p className="mute" style={{ margin: 0 }}>{t("rgS")}</p>
      <Seg big name="role" value={role} onChange={setRole} options={[["client", t("iHire"), t("iHireD")], ["talent", t("iWork"), t("iWorkD")]]} />
      {role === "talent" && <div className="fld"><label>{t("workTypeL")}</label><Seg name="workType" value={wk} onChange={setWk} options={[["digital", t("wkDigital")], ["site", t("wkSite")]]} /></div>}
      <Social />
      <div className="fld"><label>{t("nameL")}</label><input name="name" autoComplete="name" required /></div>
      <div className="fld"><label>{t("em")}</label><input name="email" type="email" autoComplete="email" required /></div>
      <div className="fld"><label>{t("pw")}</label><Pw name="pw" ac="new-password" onChange={(e) => { setSc(strength(e.target.value)); setHas(!!e.target.value); }} />
        <div className="sm">{[0, 1, 2, 3].map((i) => <s key={i} className={i < sc ? "on" : ""} />)}</div>
        <span className="mute" style={{ fontSize: ".85rem" }}>{has ? t("strength")[sc] : t("rules")}</span></div>
      <div className="chk"><input type="checkbox" name="tm" id="tm" /><span><label htmlFor="tm">{ar ? "أوافق على " : "I agree to the "}</label><Link className="lnk" to="/terms" target="_blank" rel="noreferrer">{ar ? "الشروط" : "Terms"}</Link>{ar ? " و" : " and "}<Link className="lnk" to="/privacy" target="_blank" rel="noreferrer">{ar ? "سياسة الخصوصية" : "Privacy Policy"}</Link></span></div>
      <Err k={err} /><button className="btn" disabled={busy} aria-busy={busy}>{busy ? "…" : t("create")}</button>
      <p className="mute" style={{ margin: 0 }}>{t("haveAcc")} <Link className="lnk" to="/login">{t("login")}</Link></p>
    </form>
  );
}

export function Verify() {
  const { t } = useLang(), { pending, verify } = useAuth(), nav = useNavigate(), toast = useToast();
  const [d, setD] = useState(Array(6).fill("")), [err, setErr] = useState(""), [left, setLeft] = useState(30), refs = useRef([]);
  useEffect(() => { refs.current[0]?.focus(); }, []);
  useEffect(() => { if (left > 0) { const id = setTimeout(() => setLeft(left - 1), 1000); return () => clearTimeout(id); } }, [left]);
  if (!pending) return <Navigate to="/login" replace />;
  const put = (i, v) => { const n = [...d]; n[i] = v.replace(/\D/g, "").slice(-1); setD(n); if (n[i] && i < 5) refs.current[i + 1].focus(); };
  const key = (i, e) => { if (e.key === "Backspace" && !d[i] && i > 0) refs.current[i - 1].focus(); };
  const paste = (e) => { e.preventDefault(); const s = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 6); setD(Array.from({ length: 6 }, (_, i) => s[i] || "")); };
  const submit = async (e) => {
    e.preventDefault();
    try { const u = await verify(d.join("")); toast(t("welcome")); nav(u.role === "talent" ? "/apply" : "/explore", { replace: true }); } catch (x) { setErr(x.message); }
  };
  return (
    <form className="frm bx" onSubmit={submit}>
      <h1>{t("vfT")}</h1><p className="mute" style={{ margin: 0 }}>{t("vfD")} <b>{pending.email}</b></p>
      <div className="otp" onPaste={paste}>{d.map((v, i) => <input key={i} ref={(el) => (refs.current[i] = el)} value={v} inputMode="numeric" maxLength={1} autoComplete="one-time-code" aria-label={i + 1} onChange={(e) => put(i, e.target.value)} onKeyDown={(e) => key(i, e)} />)}</div>
      <Err k={err} /><button className="btn">{t("vfBtn")}</button>
      <p style={{ textAlign: "center", margin: 0 }}><button type="button" className="lnk" disabled={left > 0} onClick={() => { setLeft(30); toast(t("codeSent")); }}>{left > 0 ? `${t("resendIn")} ${left}${t("secs")}` : t("resend")}</button></p>
    </form>
  );
}

export function Forgot() {
  const { t } = useLang(), nav = useNavigate(), toast = useToast(), [s, setS] = useState(1), [email, setEmail] = useState(""), [err, setErr] = useState("");
  const submit = async (e) => {
    e.preventDefault(); const f = e.target;
    try {
      if (s === 1) { if (!EM.test(f.email.value.trim())) return setErr("errEmail"); await auth.forgot(f.email.value); setEmail(f.email.value); setS(2); setErr(""); } // never reveal if the email exists
      else { if (!pwOk(f.pw.value)) return setErr("errPw"); await auth.reset(email, f.code.value, f.pw.value); toast(t("pwDone")); nav("/login"); }
    } catch (x) { setErr(x.message); }
  };
  return (
    <form className="frm bx" onSubmit={submit} noValidate>
      <h1>{t("fgT")}</h1>
      {s === 1 ? <><p className="mute" style={{ margin: 0 }}>{t("fgD")}</p><div className="fld"><label>{t("em")}</label><input name="email" type="email" required /></div></>
        : <><p className="mute" style={{ margin: 0 }}>{t("vfD")} <b>{email}</b>.</p>
          <div className="fld"><label>{t("code")}</label><input name="code" inputMode="numeric" maxLength={6} required /></div>
          <div className="fld"><label>{t("newPw")}</label><Pw name="pw" ac="new-password" /></div></>}
      <Err k={err} /><button className="btn">{s === 1 ? t("sendCode") : t("save")}</button><Link className="lnk" to="/login">{t("login")}</Link>
    </form>
  );
}