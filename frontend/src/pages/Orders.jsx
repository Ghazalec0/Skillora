import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { IDX } from "../utils";
import { useLang } from "../context/LangContext";
import { useToast } from "../context/ToastContext";
import Stepper from "../components/Stepper";
import ReviewBox from "../components/ReviewBox";
import { usePaged } from "../components/Pager";
import Anim from "../components/Anim";

// The client's direct orders (from a talent's service post). After payment the order cannot be cancelled by the client: a problem goes through a dispute.
export default function Orders() {
  const { t, pick, nm, fmt, money } = useLang(), toast = useToast(), [list, setList] = useState(null), [rev, setRev] = useState(null), [err, setErr] = useState("");
  const load = () => api.orders().then(setList);
  useEffect(() => { load(); }, []);
  const { items, pager } = usePaged(list || []);
  const act = async (id, a, msg) => { try { await api.orderAction(id, a); if (msg) toast(t(msg)); setErr(""); load(); } catch (x) { setErr(x.message); } };
  if (!list) return <p className="mute">{t("loading")}</p>;
  return (
    <>
      <h1 style={{ marginBottom: 18 }}>{t("ordT")}</h1>
      <p className="err" role="alert">{err && t(err)}</p>
      {list.length === 0 && <div className="notice">{t("noOrdersC")} <Link className="lnk" to="/explore">{t("browseAll")}</Link></div>}
      {items.map((o) => {
        const due = o.price - o.paid;
        return (
          <article className="ord" key={o.id}>
            <div className="row sp"><h3 dir="auto">{pick(o.service)}</h3><span className="price">{money(o.price)}</span></div>
            <div className="cols">
              <div>{["cancelled", "refunded"].includes(o.status) ? <div className="notice">{t(o.status === "refunded" ? "refunded" : "cancelled")}</div> : <Stepper steps={t("orderSteps")} i={IDX[o.status]} />}</div>
              <div>
                {!["cancelled", "refunded", "brief_sent"].includes(o.status) && o.paid > 0 && <p className="mute" style={{ margin: "0 0 8px" }}>{t("paidOf").replace("{a}", money(o.paid))}</p>}
                {o.status === "brief_sent" && <><div className="notice">{t("waitT")}</div><div className="row"><button className="btn g" onClick={() => act(o.id, "accept")}>{t("demoAcc")}</button><button className="btn g" onClick={() => act(o.id, "cancel", "cancelled")}>{t("cancelO")}</button></div></>}
                {o.status === "awaiting_payment" && <div className="row"><Link className="btn" to={`/pay/${o.id}`}>{t("toPay")}</Link><button className="btn g" onClick={() => act(o.id, "cancel", "cancelled")}>{t("cancelO")}</button></div>}
                {["in_escrow", "delivered"].includes(o.status) && due > 0 && <p style={{ margin: "0 0 8px" }}><Link className="btn" to={`/pay/${o.id}`}>{t("payRemaining")}</Link></p>}
                {o.status === "in_escrow" && o.revision && <div className="notice" dir="auto"><b>{t("revSentT")} #{fmt(o.revision.n)}:</b> {o.revision.text}</div>}
                {o.status === "delivered" && <>
                  <div className="notice"><b>{t("rel")} {fmt(o.hrs)} {t("hrs")}</b><br /><span className="mute">{t("wa")}</span></div>
                  <div className="row"><button className="btn" disabled={due > 0} onClick={() => act(o.id, "confirm", "rld")}>{t("conf")}</button><button className="btn g" onClick={() => setRev(rev === o.id ? null : o.id)}>{t("rev")}</button><button className="btn g" onClick={() => act(o.id, "dispute")}>{t("dsp")}</button></div>
                  {due > 0 && <p className="mute" style={{ margin: "6px 0 0" }}>{t("payBalanceFirst")}</p>}
                  {rev === o.id && <form onSubmit={async (e) => { e.preventDefault(); const x = e.target.text.value.trim(); if (x.length < 5) return setErr("needText"); await api.reviseOrder(o.id, x); toast(t("revSent")); setRev(null); load(); }}>
                    <div className="fld"><label>{t("revWhat")}</label><textarea name="text" /></div><button className="btn" style={{ marginTop: 8 }}>{t("revSend")}</button></form>}
                </>}
                {o.dsp && <div className="notice" style={{ color: "var(--bad)" }}>{t("dspd")}</div>}
                {o.status !== "brief_sent" && !["cancelled", "refunded"].includes(o.status) && <p style={{ margin: "10px 0 16px" }}><Link className="btn v contact" to={`/orders/${o.id}`}><Anim name="chat" size={18} interaction="hover-replay" strokeColor="#fff" /> {t("contactTalent")}</Link></p>}
                {o.status === "completed" && (o.rated ? <div className="notice">{t("alreadyRated")}</div> : <ReviewBox reviewRef={"order:" + o.id} who={nm(o.service)} onDone={load} />)}
              </div>
            </div>
          </article>
        );
      })}
      {pager}
    </>
  );
}
