import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { CATS } from "../mock/data";
import { useLang } from "../context/LangContext";
import { useToast } from "../context/ToastContext";
import { Badge, Tabs, stKind } from "../components/Ui";
import { usePaged } from "../components/Pager";
import Select from "../components/Select";
import { fdate } from "../utils";

const STATUSES = ["brief_sent", "awaiting_payment", "in_escrow", "delivered", "completed", "cancelled", "refunded"];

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
        <tbody>{items.map((o) => <tr key={o.id}><td>{post(o, o.id)}</td><td dir="auto">{post(o, pick(o.service))}</td><td>{person(o.clientEmail, o.cn)}</td><td>{person(o.talentEmail, nm(o.service))}</td><td>{money(o.service.price)}</td><td><Badge kind={stKind(o.status)}>{t("ost")[o.status]}</Badge></td><td>{fdate(o.at, ar)}</td></tr>)}</tbody></table></div>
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
          <p className="mute" style={{ margin: 0 }}>{job(a)} · {a.phone} · {a.email} · {fdate(a.at, ar)}</p>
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

// Talents with their numbers, plus Ban / Unban. DEMO DATA: the ban itself is stored by the backend later (api.banUser / api.unbanUser).
// While a talent is banned: the account cannot log in (the login page shows the reason and the duration), and their service posts are hidden
// from clients and visitors. The admin still sees them, marked "Hidden by ban". When a timed ban ends, everything opens again by itself.
const DAYS = [1, 3, 7, 14, 30, 90];
export function AdminUsers() {
  const { t, ar, fmt, money } = useLang(), toast = useToast(), [list, setList] = useState(null), [f, setF] = useState("all"), [open, setOpen] = useState(null);
  const [reason, setReason] = useState(""), [dur, setDur] = useState("0"), [err, setErr] = useState("");
  const load = () => api.adminTalents().then(setList); useEffect(() => { load(); }, []);
  const rows = (list || []).filter((x) => f === "all" || (f === "banned" ? !!x.ban : !x.ban)), { items, pager } = usePaged(rows, 7, f);
  if (!list) return <p className="mute">{t("loading")}</p>;
  const reset = () => { setOpen(null); setReason(""); setDur("0"); setErr(""); };
  const ban = async (x) => {
    if (reason.trim().length < 5) return setErr("needReason");
    try { await api.banUser(x.email, { reason: reason.trim(), days: +dur }); toast(t("banDone")); reset(); load(); } catch (e) { setErr(e.message); }
  };
  const unban = async (x) => { await api.unbanUser(x.email); toast(t("unbanDone")); load(); };
  const nums = (x) => [["stServices", fmt(x.services)], ["stOrders", fmt(x.orders)], ["stDone", fmt(x.completed)], ["stProps", fmt(x.proposals)], ["stRating", x.reviews ? `${fmt(x.rating)} (${fmt(x.reviews)})` : "-"], ["stTrust", x.trust ? fmt(x.trust) : "-"], ["stEarned", money(x.earned)]];
  return (
    <>
      <h1 style={{ marginBottom: 6 }}>{t("nUsers")}</h1>
      <p className="mute" style={{ margin: "0 0 14px" }}>{t("banDemoNote")}</p>
      <Tabs value={f} onChange={setF} items={[["all", t("all")], ["active", t("stActive")], ["banned", t("stBanned")]]} />
      {!items.length && <p className="mute">{t("none")}</p>}
      {items.map((x) => (
        <article className={"ord" + (x.ban ? " banned" : "")} key={x.email}>
          <div className="row sp">
            <div><h3 style={{ margin: 0 }}>{ar && x.na ? x.na : x.name}</h3><span className="mute" style={{ fontSize: ".85rem" }}>{x.email}</span></div>
            <div className="row">
              <Badge kind={x.ban ? "bad" : "ok"}>{x.ban ? (x.ban.permanent ? t("banPermBadge") : t("stBanned")) : t("stActive")}</Badge>
              {x.ban ? <button className="btn g" onClick={() => unban(x)}>{t("unbanBtn")}</button>
                : <button className="btn g" onClick={() => (open === x.email ? reset() : (reset(), setOpen(x.email)))}>{open === x.email ? t("cancelBtn") : t("banBtn")}</button>}
            </div>
          </div>
          <dl className="nums">{nums(x).map(([k, v]) => <div key={k}><dt>{t(k)}</dt><dd>{v}</dd></div>)}</dl>
          {x.ban && <div className="notice ban">
            <p style={{ margin: "0 0 4px" }}><b>{t("banReasonL")}:</b> <span dir="auto">{x.ban.reason}</span></p>
            <p style={{ margin: "0 0 4px" }}><b>{t("banSince")}:</b> {fdate(x.ban.at, ar)} · {x.ban.permanent ? t("banPermanent") : `${t("banUntil")}: ${fdate(x.ban.until, ar)} (${t("banLeft").replace("{n}", fmt(Math.max(1, Math.ceil((x.ban.until - Date.now()) / 864e5))))})`}</p>
            <p className="mute" style={{ margin: 0, fontSize: ".85rem" }}>{t("banHiddenN").replace("{n}", fmt(x.services))}</p>
          </div>}
          {open === x.email && !x.ban && <div style={{ marginTop: 12 }}>
            <div className="fld"><label>{t("banReasonL")}</label><textarea value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} /></div>
            <div className="fld"><label>{t("banDuration")}</label><Select value={dur} onChange={setDur} label={t("banDuration")} options={[["0", t("banPerm")], ...DAYS.map((d) => [String(d), t("banDays").replace("{n}", fmt(d))])]} /></div>
            <p className="mute" style={{ fontSize: ".85rem" }}>{t("banEffect")}</p>
            <p className="err" role="alert">{err && t(err)}</p>
            <button className="btn" onClick={() => ban(x)}>{t("banConfirm")}</button>
          </div>}
        </article>))}
      {pager}
    </>
  );
}
