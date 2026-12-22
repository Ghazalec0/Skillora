import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { CATS } from "../mock/data";
import { useLang } from "../context/LangContext";
import { useConfirm } from "../context/ConfirmContext";
import { useToast } from "../context/ToastContext";
import { Badge, Tabs, stKind } from "../components/Ui";
import { usePaged } from "../components/Pager";
import Select from "../components/Select";
import { fdate } from "../utils";

const STATUSES = ["brief_sent", "awaiting_payment", "in_escrow", "delivered", "completed", "cancelled", "refunded", "disputed"];

// Bars with numbers on both axes: the vertical axis shows counts, the horizontal axis shows the time (hours, days or months).
function BarChart({ series, labels, label }) {
  const { fmt } = useLang(), max = Math.max(1, ...series), ticks = [max, Math.round(max / 2), 0], every = Math.ceil(series.length / 8);
  return (
    <div className="chart" role="img" aria-label={label}>
      <div className="yax">{ticks.map((v, i) => <span key={i}>{fmt(v)}</span>)}</div>
      <div className="plot">
        <div className="bars">{series.map((n, i) => <i key={i} title={`${labels[i]}: ${n}`} style={{ height: `${(n / max) * 100}%` }} />)}</div>
        <div className="xax">{labels.map((l, i) => <span key={i}>{i % every === 0 ? l : ""}</span>)}</div>
      </div>
    </div>
  );
}

export function Dashboard() {
  const { t, fmt, money } = useLang(), [r, setR] = useState("week"), [s, setS] = useState(null);
  useEffect(() => { api.stats(r).then(setS); }, [r]);
  const mx = s ? Math.max(1, ...Object.values(s.by)) : 1;
  const delta = s && s.prev ? Math.round(((s.total - s.prev) / s.prev) * 100) : null;
  return (
    <>
      <h1 style={{ marginBottom: 14 }}>{t("nDash")}</h1>
      <Tabs value={r} onChange={setR} items={[["today", t("today")], ["week", t("last7")], ["month", t("last30")], ["year", t("lastYear")], ["all", t("sinceLaunch")]]} />
      {s && <>
        <div className="kpi">
          <div className="bx"><span className="mute">{t("totalOrders")}</span><h2>{fmt(s.total)}</h2><small className="mute">{delta === null ? "-" : `${delta > 0 ? "+" : ""}${fmt(delta)}% ${t("vsPrev")}`}</small></div>
          <div className="bx"><span className="mute">{t("ost").completed}</span><h2>{fmt(s.by.completed || 0)}</h2></div>
          <div className="bx"><span className="mute">{t("commission")}</span><h2>{money(s.revenue)}</h2></div>
          <div className="bx"><Link className="lnk" to="/admin/talents">{t("nApps")}</Link><h2>{fmt(s.pendingApps)}</h2></div>
          <div className="bx"><Link className="lnk" to="/tickets">{t("openTickets")}</Link><h2>{fmt(s.openTickets)}</h2></div>
          <div className="bx"><Link className="lnk" to="/admin/users">{t("bannedKpi")}</Link><h2>{fmt(s.banned || 0)}</h2></div>
        </div>
        <div className="bx"><h3>{t("ordersOverTime")}</h3><BarChart series={s.series} labels={s.labels} label={t("ordersOverTime")} /></div>
        <div className="bx"><h3>{t("byStatus")}</h3>{STATUSES.map((k) => <div className="hbar" key={k}><b>{t("ost")[k]}</b><i style={{ width: `${((s.by[k] || 0) / mx) * 60}%` }} /><span>{fmt(s.by[k] || 0)}</span></div>)}</div>
      </>}
    </>
  );
}

export function AdminOrders() {
  const { t, ar, pick, nm, money } = useLang(), [list, setList] = useState(null), [f, setF] = useState("all"), [gone, setGone] = useState(null);
  useEffect(() => { api.allOrders().then(setList); }, []);
  const rows = (list || []).filter((o) => f === "all" || o.status === f), { items, pager } = usePaged(rows, 15, f);
  if (!list) return <p className="mute">{t("loading")}</p>;
  // The service name and the order number open the post. If the post was deleted, a note says so. Names open the profile.
  const post = (o, label) => o.live ? <Link className="lnk" to={`/service/${o.sid}`}>{label}</Link> : <button type="button" className="lnk" onClick={() => setGone(o.id)}>{label}</button>;
  const person = (email, label) => email ? <Link className="lnk" to={`/u/${encodeURIComponent(email)}`}>{label}</Link> : label;
  return (
    <>
      <h1 style={{ marginBottom: 14 }}>{t("nAllOrders")}</h1>
      <Tabs value={f} onChange={setF} items={[["all", t("all")], ...STATUSES.map((k) => [k, t("ost")[k]])]} />
      {gone && <div className="notice" role="status">{t("postGone")} <button type="button" className="lnk" onClick={() => setGone(null)}>{t("closeL")}</button></div>}
      <div className="tw"><table className="tbl"><thead><tr><th>#</th><th>{t("service")}</th><th>{t("client")}</th><th>{t("talent")}</th><th>{t("price")}</th><th>{t("status")}</th><th>{t("date")}</th></tr></thead>
        <tbody>{items.map((o) => <tr key={o.id}><td>{post(o, o.id)}</td><td dir="auto">{post(o, pick(o.service))}</td><td>{person(o.clientEmail, o.cn)}</td><td>{person(o.talentEmail, nm(o.service))}</td><td>{money(o.service.price)}</td><td><Badge kind={stKind(o.status)}>{t("ost")[o.status]}</Badge>{o.dsp && o.dispute && <div style={{ marginTop: 6, maxWidth: 260 }}><p style={{ margin: "0 0 4px" }}><b>{t("dspBy")} {o.dispute.by === "client" ? t("dspClient") : t("dspTalent")}:</b> {o.dispute.reason}</p><p className="mute" style={{ margin: "0 0 6px", fontSize: ".85rem" }}>{t("holdUntil")} {fdate(o.dispute.hold, ar)}</p><div className="row">{[["release", "rRelease"], ["refund", "rRefund"], ["split", "rSplit"]].map(([d, k]) => <button key={d} className="btn g" disabled={Date.now() < o.dispute.hold} onClick={() => api.resolveOrderDispute(o.id, d).then(() => location.reload())}>{t(k)}</button>)}</div>{Date.now() < o.dispute.hold && <p className="mute" style={{ margin: "6px 0 0", fontSize: ".85rem" }}>{t("holdLocked")}</p>}</div>}</td><td>{fdate(o.at, ar)}</td></tr>)}</tbody></table></div>
      {pager}
    </>
  );
}

export function AdminTalents() {
  const { t, ar } = useLang(), toast = useToast(), [list, setList] = useState(null), [f, setF] = useState("pending"), [open, setOpen] = useState(null), [reason, setReason] = useState(""), [err, setErr] = useState("");
  const load = () => api.applications().then(setList); useEffect(() => { load(); }, []);
  const rows = (list || []).filter((a) => a.status === f), { items, pager } = usePaged(rows, 15, f);
  if (!list) return <p className="mute">{t("loading")}</p>;
  // The decision is also sent to the applicant by email (with the reason when rejected). The email is sent by the backend.
  const decide = async (a, ok) => { if (!ok && reason.trim().length < 5) return setErr("needReason"); await api.reviewApplication(a.id, ok ? "approved" : "rejected", ok ? "" : reason.trim()); setReason(""); setErr(""); setOpen(null); toast(t("emailSent")); load(); };
  const job = (a) => (a.job === "other" ? a.other : (() => { const c = CATS.find((x) => x[0] === a.job); return ar ? c[3] : c[2]; })());
  return (
    <>
      <h1 style={{ marginBottom: 14 }}>{t("nApps")}</h1>
      <Tabs value={f} onChange={setF} items={[["pending", t("ast").pending], ["approved", t("ast").approved], ["rejected", t("ast").rejected]]} />
      {items.map((a) => (
        <article className="ord" key={a.id}>
          <div className="row sp"><h3>{a.name}</h3><button className="btn g" onClick={() => setOpen(open === a.id ? null : a.id)}>{open === a.id ? t("hide") : t("review")}</button></div>
          <p className="mute" style={{ margin: 0 }}>{job(a)} Â· {a.phone} Â· {a.email} Â· {fdate(a.at, ar)}</p>
          {open === a.id && <div style={{ marginTop: 12 }}>
            <p dir="auto">{a.bio}</p><p><b>{t("selfieId")}:</b> {a.selfie}</p>{a.extra.length > 0 && <p><b>{t("extraFiles")}:</b> {a.extra.join(", ")}</p>}
            {a.status === "pending" && <><div className="fld"><label>{t("rejectReason")}</label><input value={reason} onChange={(e) => setReason(e.target.value)} /></div><p className="mute" style={{ fontSize: ".85rem" }}>{t("emailNote")}</p><p className="err" role="alert">{err && t(err)}</p>
              <div className="row"><button className="btn" onClick={() => decide(a, true)}>{t("approve")}</button><button className="btn g" onClick={() => decide(a, false)}>{t("reject")}</button></div></>}
          </div>}
        </article>))}
      {pager}
    </>
  );
}

// Every user of the website, with the actions of the admin: make admin / talent / client, send an e-mail, ban (timed or permanent) and delete.
// A banned user cannot log in (the login page shows the reason and the duration) and their posts are hidden; when a timed ban ends everything opens again by itself.
// Deleting removes the account from the website (login, posts, sessions); the orders and payments stay for the money history, and the e-mail can sign up again.
const DAYS = [1, 3, 7, 14, 30, 90];
const ROLE_KEY = { admin: "auAdmin", talent: "auTalent", client: "auClient" };
export function AdminUsers() {
  const { t, ar, fmt } = useLang(), toast = useToast(), confirm = useConfirm(), [list, setList] = useState(null), [f, setF] = useState("all"), [q, setQ] = useState(""), [open, setOpen] = useState(null);
  const [mode, setMode] = useState("ban"), [reason, setReason] = useState(""), [dur, setDur] = useState("0"), [subject, setSubject] = useState(""), [body, setBody] = useState(""), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  const load = () => api.adminUsers().then(setList); useEffect(() => { load(); }, []);
  const needle = q.trim().toLowerCase();
  const rows = (list || []).filter((x) => (f === "all" || (f === "banned" ? !!x.ban : x.role === f)) && (!needle || `${x.name} ${x.na || ""} ${x.email}`.toLowerCase().includes(needle))), { items, pager } = usePaged(rows, 8, f + needle);
  if (!list) return <p className="mute">{t("loading")}</p>;
  const reset = () => { setOpen(null); setReason(""); setDur("0"); setSubject(""); setBody(""); setErr(""); };
  const run = async (fn, done) => { setBusy(true); setErr(""); try { await fn(); toast(t(done)); reset(); await load(); } catch (e) { setErr(e.message); } finally { setBusy(false); } };
  const toggle = (x, m) => (open === x.email && mode === m ? reset() : (reset(), setOpen(x.email), setMode(m)));
  const setRole = (x, role) => run(() => api.setUserRole(x.email, role), "auRoleDone");
  const remove = async (x) => { if (await confirm(t("auDelText"), { tone: "danger", title: t("auDelTitle"), ok: t("auDelete") })) run(() => api.deleteUser(x.email), "auDeleted"); };
  const count = (role) => (list || []).filter((x) => (role === "banned" ? !!x.ban : role === "all" || x.role === role)).length;
  return (
    <>
      <h1 style={{ marginBottom: 6 }}>{t("nUsers")}</h1>
      <p className="mute" style={{ margin: "0 0 14px" }}>{t("auNote")}</p>
      <div className="fld" style={{ maxWidth: 420 }}><input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("auSearch")} aria-label={t("auSearch")} /></div>
      <Tabs value={f} onChange={setF} items={[["all", `${t("all")} (${fmt(count("all"))})`], ["admin", `${t("auAdmin")} (${fmt(count("admin"))})`], ["talent", `${t("auTalent")} (${fmt(count("talent"))})`], ["client", `${t("auClient")} (${fmt(count("client"))})`], ["banned", `${t("stBanned")} (${fmt(count("banned"))})`]]} />
      {!items.length && <p className="mute">{t("none")}</p>}
      {items.map((x) => (
        <article className={"ord" + (x.ban ? " banned" : "")} key={x.email}>
          <div className="row sp">
            <div><h3 style={{ margin: 0 }}>{ar ? x.na || x.name : x.name}{x.me && <small className="mute"> ({t("auYou")})</small>}</h3><span className="mute" style={{ fontSize: ".85rem" }}>{x.email}</span></div>
            <div className="row">
              <Badge kind={x.role === "admin" ? "warn" : x.role === "talent" ? "ok" : ""}>{t(ROLE_KEY[x.role])}</Badge>
              {x.ban && <Badge kind="bad">{x.ban.permanent ? t("banPermBadge") : t("stBanned")}</Badge>}
            </div>
          </div>
          <p className="mute" style={{ margin: "6px 0 0", fontSize: ".85rem" }}>{t("auJoined")}: {fdate(x.joined, ar)} Â· {t("stServices")}: {fmt(x.services)} Â· {t("stOrders")}: {fmt(x.orders)}{x.city ? ` Â· ${x.city}` : ""}</p>
          {x.ban && <div className="notice ban">
            <p style={{ margin: "0 0 4px" }}><b>{t("banReasonL")}:</b> <span dir="auto">{x.ban.reason}</span></p>
            <p style={{ margin: 0 }}><b>{t("banSince")}:</b> {fdate(x.ban.at, ar)} Â· {x.ban.permanent ? t("banPermanent") : `${t("banUntil")}: ${fdate(x.ban.until, ar)} (${t("banLeft").replace("{n}", fmt(Math.max(1, Math.ceil((x.ban.until - Date.now()) / 864e5))))})`}</p>
          </div>}
          <div className="uact">
            {!x.me && x.role !== "admin" && <button className="btn g sm" disabled={busy} onClick={() => setRole(x, "admin")}>{t("auMkAdmin")}</button>}
            {!x.me && x.role !== "talent" && <button className="btn g sm" disabled={busy} onClick={() => setRole(x, "talent")}>{t("auMkTalent")}</button>}
            {!x.me && x.role !== "client" && <button className="btn g sm" disabled={busy} onClick={() => setRole(x, "client")}>{t("auMkClient")}</button>}
            <button className="btn g sm" onClick={() => toggle(x, "mail")}>{open === x.email && mode === "mail" ? t("cancelBtn") : t("auMail")}</button>
            {!x.me && x.role !== "admin" && (x.ban ? <button className="btn g sm" disabled={busy} onClick={() => run(() => api.unbanUser(x.email), "unbanDone")}>{t("unbanBtn")}</button> : <button className="btn g sm" onClick={() => toggle(x, "ban")}>{open === x.email && mode === "ban" ? t("cancelBtn") : t("auBan")}</button>)}
            {!x.me && x.role !== "admin" && <button className="btn g sm danger" disabled={busy} onClick={() => remove(x)}>{t("auDelete")}</button>}
          </div>
          {open === x.email && mode === "mail" && <div style={{ marginTop: 12 }}>
            <div className="fld"><label>{t("auSubject")}</label><input value={subject} onChange={(e) => setSubject(e.target.value)} maxLength={120} /></div>
            <div className="fld"><label>{t("auMessage")}</label><textarea value={body} onChange={(e) => setBody(e.target.value)} maxLength={3000} /></div>
            <p className="err" role="alert">{err && t(err)}</p>
            <button className="btn" disabled={busy} onClick={() => run(() => api.emailUser(x.email, { subject: subject.trim(), message: body.trim() }), "auSent")}>{t("auSend")}</button>
          </div>}
          {open === x.email && mode === "ban" && !x.ban && <div style={{ marginTop: 12 }}>
            <div className="fld"><label>{t("banReasonL")}</label><textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} /></div>
            <div className="fld"><label>{t("banDuration")}</label><Select value={dur} onChange={setDur} label={t("banDuration")} options={[["0", t("banPerm")], ...DAYS.map((d) => [String(d), t("banDays").replace("{n}", fmt(d))])]} /></div>
            <p className="mute" style={{ fontSize: ".85rem" }}>{t("banEffect")}</p>
            <p className="err" role="alert">{err && t(err)}</p>
            <button className="btn" disabled={busy} onClick={() => (reason.trim().length < 5 ? setErr("needReason") : run(() => api.banUser(x.email, { reason: reason.trim(), days: +dur }), "banDone"))}>{t("banConfirm")}</button>
          </div>}
          {err && open !== x.email && <p className="err" role="alert">{t(err)}</p>}
        </article>))}
      {pager}
    </>
  );
}


export function AdminCategories() {
  const { t, ar } = useLang(), toast = useToast(), [list, setList] = useState(null), [f, setF] = useState({ key: "", en: "", ar: "" }), [err, setErr] = useState("");
  const load = () => api.categories().then(setList).catch(() => setList(CATS.map((c) => ({ key: c[0], en: c[2], ar: c[3] }))));
  useEffect(() => { load(); }, []);
  const add = async () => {
    setErr("");
    try { await api.createCategory({ key: f.key.trim().toLowerCase(), en: f.en.trim(), ar: f.ar.trim() }); setF({ key: "", en: "", ar: "" }); toast(t("catAdded")); load(); }
    catch (e) { setErr(e.message); }
  };
  const del = async (k) => { await api.deleteCategory(k); toast(t("catDeleted")); load(); };
  return (
    <>
      <h1 style={{ marginBottom: 14 }}>{t("nCats")}</h1>
      <div className="bx" style={{ marginBottom: 14 }}>
        <h3>{t("addCat")}</h3>
        <div className="row" style={{ gap: 10, flexWrap: "wrap" }}>
          <div className="fld" style={{ flex: 1, minWidth: 160 }}><label>{t("catKey")}</label><input value={f.key} onChange={(e) => setF({ ...f, key: e.target.value })} placeholder="video" /></div>
          <div className="fld" style={{ flex: 1, minWidth: 160 }}><label>{t("catEn")}</label><input value={f.en} onChange={(e) => setF({ ...f, en: e.target.value })} placeholder="Video editing" /></div>
          <div className="fld" style={{ flex: 1, minWidth: 160 }}><label>{t("catAr")}</label><input value={f.ar} onChange={(e) => setF({ ...f, ar: e.target.value })} /></div>
        </div>
        {err && <p className="err">{t(err)}</p>}
        <button className="btn" disabled={!f.key.trim() || !f.en.trim() || !f.ar.trim()} onClick={add}>{t("addCat")}</button>
      </div>
      {!list ? <p className="mute">{t("loading")}</p> : list.map((c) => (
        <article className="ord" key={c.key}>
          <div className="row sp"><h3>{ar ? c.ar : c.en}</h3><button className="btn g" onClick={() => del(c.key)}>{t("delete") || "Delete"}</button></div>
          <p className="mute" style={{ margin: 0 }}>{c.key} Â· {c.en} Â· {c.ar}</p>
        </article>
      ))}
    </>
  );
}

