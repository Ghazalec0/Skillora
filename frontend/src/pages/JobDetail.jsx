import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import { CATS } from "../mock/data";
import { useAuth } from "../context/AuthContext";
import { useLang } from "../context/LangContext";
import TrText from "../components/TrText";
import { useToast } from "../context/ToastContext";
import { useConfirm } from "../context/ConfirmContext";
import { Badge, stKind } from "../components/Ui";
import Stepper from "../components/Stepper";
import Media from "../components/Media";
import Chat from "../components/Chat";
import ReviewBox from "../components/ReviewBox";
import CommissionCalc from "../components/CommissionCalc";
import { MIN_DEPOSIT, fdate } from "../utils";
import Anim from "../components/Anim";
import PayMethods, { payError, payOptions } from "../components/PayMethods";

const STEP = { open: 0, in_progress: 1, disputed: 1, completed: 2 };

// One page for every role. What you see and can do depends on who you are.
export default function JobDetail() {
  const { id } = useParams(), { user } = useAuth(), { t, ar, fmt, money } = useLang(), toast = useToast(), confirm = useConfirm(), nav = useNavigate();
  const [j, setJ] = useState(null), [err, setErr] = useState(""), [dsp, setDsp] = useState(false), [rev, setRev] = useState(false), [price, setPrice] = useState(""), [calc, setCalc] = useState(null), [amount, setAmount] = useState(""), [methods, setMethods] = useState(null), [how, setHow] = useState({ method: "", phone: "" });
  const load = () => api.job(id).then((x) => { setJ(x); setAmount(String(x.price ? x.price - (x.paid || 0) : "")); }).catch((x) => setErr(x.message));
  useEffect(() => { load(); }, [id]);
  useEffect(() => { api.paymentMethods().then(setMethods); }, []);
  if (!j) return <p className="mute">{err ? t(err) : t("loading")}</p>;
  const run = async (fn, msg) => { try { const r = await fn(); setErr(""); if (msg) toast(t(msg)); load(); return r; } catch (x) { setErr(x.message); } };
  const admin = user?.role === "admin", owner = user?.email === j.client, talent = user?.role === "talent";
  const mine = j.proposals.find((p) => p.by === user?.email), hired = !!user && j.acceptedBy === user.email;
  const open = j.status === "open", prog = j.status === "in_progress", disp = j.status === "disputed", done = j.status === "completed";
  const paid = j.paid || 0, due = (j.price || 0) - paid, minPay = paid === 0 ? Math.ceil((j.price || 0) * MIN_DEPOSIT) : 1;
  const canEdit = (owner && open) || (admin && ["open", "completed", "cancelled"].includes(j.status));
  const locked = disp && Date.now() < j.dispute.hold, daysLeft = disp ? Math.max(0, Math.ceil((j.dispute.hold - Date.now()) / 864e5)) : 0;
  const cat = CATS.find((c) => c[0] === j.cat);
  const propose = (e) => {
    e.preventDefault(); const f = e.target, p = +f.price.value;
    if (!(p >= j.min && p <= j.max)) return setErr("errRange"); if (!calc) return setErr("errCalc");
    if (f.text.value.trim().length < 20) return setErr("errCover");
    run(() => api.sendProposal(j.id, { price: p, days: +f.days.value, text: f.text.value.trim() }), "propSent");
  };
  const conference = async () => { const tk = await run(() => api.createTicket({ type: "conference", subject: j.title, text: j.dispute?.reason || j.title, ref: "job:" + j.id })); if (tk) nav(`/tickets/${tk.id}`); };
  const del = async () => { if (!(await confirm(t("confirmDelJob"), { tone: "danger" }))) return; try { await api.deleteJob(j.id); toast(t("saved")); nav("/jobs"); } catch (x) { setErr(x.message); } };
  return (
    <div style={{ maxWidth: 820 }}>
      <div className="row sp"><h1 dir="auto">{j.title}</h1><Badge kind={stKind(j.status)}>{t("jstat")[j.status]}</Badge></div>
      <p className="mute">{cat ? (ar ? cat[3] : cat[2]) : j.cat} · {t("postedOn")} {fdate(j.at, ar)} · <Link className="lnk" to={`/u/${encodeURIComponent(j.client)}`}>{j.cn}</Link> · {fmt(j.n)} {t("proposalsN")}</p>
      <div className="bx"><TrText text={j.desc} style={{ marginTop: 0 }} /><Media items={j.media} /><b>{t("budgetL")}: {money(j.min)} - {money(j.max)}</b>
        {canEdit && <div className="row" style={{ marginTop: 12 }}><Link className="btn g" to={`/jobs/${j.id}/edit`}>{t("editJob")}</Link><button type="button" className="btn g" onClick={del}>{t("deleteJob")}</button></div>}</div>

      {j.status !== "cancelled" && <div className="bx"><Stepper steps={t("jobSteps")} i={STEP[j.status]} /></div>}

      {(prog || disp || done) && j.price && (
        <div className="bx"><div className="row sp"><h3>{t("escT")}</h3><Badge kind={j.escrow === "held" ? "ok" : ""}>{t("esc")[j.escrow]}</Badge></div>
          <p className="price" style={{ margin: "4px 0" }}>{money(j.price)} <span className="mute" style={{ fontSize: ".85rem" }}>({t("paidOf").replace("{a}", money(paid))})</span></p>
          {prog && owner && due > 0 && <form className="calc" onSubmit={(e) => { e.preventDefault(); const bad = payError(how); if (bad) return setErr(bad); run(() => api.fundJob(j.id, +amount, payOptions(how)), "fundedMsg"); }}>
            <label>{t("payAmount")} ({t("egp")})</label>
            <div className="row"><input type="number" step="100" min={minPay} max={due} value={amount} onChange={(e) => setAmount(e.target.value)} style={{ maxWidth: 180 }} /></div>
            <PayMethods methods={methods} value={how} onChange={setHow} />
            <button className="btn" style={{ marginTop: 10 }} disabled={!how.method}>{t("payNow")}</button>
            <input type="range" min={minPay} max={due} step="1" value={amount || due} onChange={(e) => setAmount(e.target.value)} />
            <p className="mute" style={{ margin: 0, fontSize: ".85rem" }}>{paid === 0 ? t("depositNote").replace("{min}", money(minPay)) : t("remainingNote").replace("{n}", money(due))}</p></form>}
          {prog && hired && paid === 0 && <div className="notice">{t("waitFund")}</div>}
          {prog && hired && paid > 0 && !j.delivered && <>{j.revision && <div className="notice" dir="auto"><b>{t("revReq")} #{fmt(j.revision.n)}:</b> {j.revision.text}</div>}<button className="btn" onClick={() => run(() => api.deliverJob(j.id), "delivered")}>{t("deliverJob")}</button></>}
          {prog && owner && paid > 0 && j.delivered && <div className="row">
            <button className="btn" disabled={due > 0} onClick={() => run(() => api.confirmJob(j.id), "released")}>{t("confirmRel")}</button>
            <button className="btn g" onClick={() => setRev(!rev)}>{t("rev")}</button></div>}
          {prog && owner && j.delivered && due > 0 && <p className="mute" style={{ margin: "6px 0 0" }}>{t("payBalanceFirst")}</p>}
          {rev && <form onSubmit={(e) => { e.preventDefault(); const x = e.target.text.value.trim(); if (x.length < 5) return setErr("needText"); run(() => api.reviseJob(j.id, x), "revSent").then(() => setRev(false)); }}>
            <div className="fld"><label>{t("revWhat")}</label><textarea name="text" /></div><button className="btn" style={{ marginTop: 8 }}>{t("revSend")}</button></form>}
          {prog && (owner || hired) && paid > 0 && !dsp && <p style={{ margin: "10px 0 0" }}><button className="btn g" onClick={() => setDsp(true)}>{t("openDsp")}</button></p>}
          {dsp && <form onSubmit={(e) => { e.preventDefault(); const r = e.target.reason.value.trim(); if (r.length < 10) return setErr("errJD"); run(() => api.disputeJob(j.id, r)).then(() => setDsp(false)); }}>
            <div className="fld"><label>{t("dspReason")}</label><textarea name="reason" /></div><div className="row" style={{ marginTop: 8 }}><button className="btn">{t("dspSend")}</button><button type="button" className="btn g" aria-label={t("aClose")} onClick={() => setDsp(false)}><Anim name="close" size={20} interaction="hover-replay" strokeColor="currentColor" /></button></div></form>}
        </div>)}

      {disp && <div className="notice" style={{ borderInlineStart: "4px solid var(--bad)" }}>
        <b>{t("dspBanner")}</b><p style={{ margin: "6px 0" }}>{t("dspBy")} {j.dispute.by === "client" ? t("dspClient") : t("dspTalent")}: {j.dispute.reason}</p>
        <p style={{ margin: "0 0 8px" }}>{t("holdUntil")} <b>{fdate(j.dispute.hold, ar)}</b>{locked && <> ({fmt(daysLeft)} {t("daysLeft")})</>}</p>
        {(owner || hired || admin) && <p style={{ margin: "0 0 8px" }}><button type="button" className="btn v" onClick={conference}>{admin ? t("startConf") : t("reqConf")}</button></p>}
        {admin && <><b>{t("resolveT")}</b><div className="row" style={{ marginTop: 8 }}>{[["release", "rRelease"], ["refund", "rRefund"], ["split", "rSplit"]].map(([d, k]) =>
          <button key={d} className="btn g" disabled={locked} onClick={() => run(() => api.resolveDispute(j.id, d), "saved")}>{t(k)}</button>)}</div>{locked && <p className="mute" style={{ margin: "8px 0 0" }}>{t("holdLocked")}</p>}</>}
      </div>}

      {(prog || disp || done) && (owner || hired) && <Chat thread={"job-" + j.id} title={t(owner ? "contactTalent" : "contactClient")} />}
      {done && (owner || hired) && (j.rated ? <div className="notice">{t("alreadyRated")}</div> : <ReviewBox reviewRef={"job:" + j.id} who={owner ? j.hiredName : j.cn} onDone={load} />)}

      <p className="err" role="alert">{err && t(err)}</p>

      {talent && !mine && open && <form className="bx v" onSubmit={propose} noValidate>
        <h3>{t("sendProp")}</h3><p className="mute" style={{ margin: 0 }}>{t("rangeHint").replace("{min}", money(j.min)).replace("{max}", money(j.max))}</p>
        <div className="row"><div className="fld" style={{ flex: 1 }}><label>{t("yourPrice")}</label><input name="price" type="number" step="100" min={j.min} max={j.max} value={price} onChange={(e) => setPrice(e.target.value)} required /></div>
          <div className="fld" style={{ flex: 1 }}><label>{t("days")}</label><input name="days" type="number" min="1" defaultValue="3" required /></div></div>
        <div className="fld"><label>{t("coverMsg")}</label><textarea name="text" required /></div>
        <CommissionCalc price={+price || 0} onResult={setCalc} />
        <button className="btn v" style={{ marginTop: 10 }} disabled={!calc}>{t("sendProp")}</button>{!calc && <p className="mute" style={{ margin: "6px 0 0", fontSize: ".85rem" }}>{t("calcFirst")}</p>}</form>}
      {talent && !open && !mine && !hired && <div className="notice">{t("closedProps")}</div>}
      {!user && open && <div className="notice">{t("loginToPropose")} <Link className="lnk" to="/login">{t("login")}</Link></div>}

      {(owner || admin || mine) && <><h2 style={{ margin: "22px 0 10px" }}>{t(owner || admin ? "propT" : "yourProp")}</h2>
        {!j.proposals.length && <p className="mute">{t("noProps")}</p>}
        {j.proposals.map((p) => (
          <article className="bx" key={p.id}>
            <div className="row sp"><Link className="lnk" to={`/u/${encodeURIComponent(p.by)}`}><b>{p.bn}</b></Link><span className="row"><Badge kind={stKind(p.status)}>{t("pstat")[p.status]}</Badge><span className="price">{money(p.price)}</span></span></div>
            <p className="mute" style={{ margin: "4px 0" }}>{p.days} {t("days")} · {fdate(p.at, ar)}</p><TrText text={p.text} style={{ margin: "6px 0 0" }} />
            {p.net !== undefined && (mine?.id === p.id || admin) && <p className="mute" style={{ margin: "6px 0 0", fontSize: ".85rem" }}>{t("platformFee")}: {money(p.fee)} · {t("youReceive")}: {money(p.net)}</p>}
            {owner && open && p.status === "pending" && <p style={{ margin: "10px 0 0" }}><button className="btn" onClick={() => run(() => api.acceptProposal(p.id), "accepted")}>{t("accept")}</button></p>}
            {mine && p.id === mine.id && p.status === "pending" && <p style={{ margin: "10px 0 0" }}><button className="btn g" onClick={async () => { if (!(await confirm(t("confirmWithdraw"), { tone: "danger", title: t("withdrawTitle"), ok: t("withdraw") }))) return; run(() => api.withdrawProposal(p.id), "saved"); }}>{t("withdraw")}</button></p>}
          </article>))}</>}
    </div>
  );
}
