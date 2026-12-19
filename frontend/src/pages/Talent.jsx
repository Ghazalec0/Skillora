import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../context/AuthContext";
import { useLang } from "../context/LangContext";
import TrText from "../components/TrText";
import { useToast } from "../context/ToastContext";
import { Badge, TalentGate, Tabs } from "../components/Ui";
import Stepper from "../components/Stepper";
import ReviewBox from "../components/ReviewBox";
import { usePaged } from "../components/Pager";
import { IDX, fdate, shortId } from "../utils";
import Anim from "../components/Anim";

// "My Achievements": the orders a talent receives and delivers, and the finished work.
export function Clients() {
  const { t, ar, pick, fmt, money } = useLang(), toast = useToast(), [list, setList] = useState(null), [err, setErr] = useState("");
  const load = () => api.orders().then(setList); useEffect(() => { load(); }, []);
  const { items, pager } = usePaged(list || []);
  const act = async (id, a) => { try { await api.orderAction(id, a); toast(t("saved")); setErr(""); load(); } catch (x) { setErr(x.message); } };
  const done = (list || []).filter((o) => o.status === "completed").length;
  return (
    <TalentGate>
      <h1 style={{ marginBottom: 6 }}>{t("nClients")}</h1>
      {list && <p className="mute">{t("achCount").replace("{n}", fmt(done))}</p>}
      <p className="err" role="alert">{err && t(err)}</p>
      {list && !list.length && <p className="mute">{t("noOrders")}</p>}
      {items.map((o) => (
        <article className="ord" key={o.id}>
          <div className="row sp"><h3 dir="auto">{pick(o.service)}</h3><span className="price">{money(o.price)}</span></div>
          <p className="mute" style={{ margin: "0 0 8px" }}>{t("client")}: <Link className="lnk" to={`/u/${encodeURIComponent(o.client)}`}>{o.cn}</Link> · {fdate(o.at, ar)} · {t("paidOf").replace("{a}", money(o.paid))}</p>
          <div className="cols"><div>{IDX[o.status] !== undefined ? <Stepper steps={t("orderSteps")} i={IDX[o.status]} /> : <div className="notice">{t("ost")[o.status]}</div>}</div>
            <div>{o.brief && <div className="notice"><b>{t("bs")}:</b> <TrText as="span" text={o.brief} /></div>}
              {o.status === "brief_sent" && <button className="btn" onClick={() => act(o.id, "accept")}>{t("acceptBrief")}</button>}
              {o.status === "awaiting_payment" && <div className="notice">{t("awaitPay")}</div>}
              {o.status === "in_escrow" && <>{o.revision && <div className="notice" dir="auto"><b>{t("revReq")} #{fmt(o.revision.n)}:</b> {o.revision.text}</div>}{o.paid > 0 ? <button className="btn" onClick={() => act(o.id, "deliver")}>{t("deliverWork")}</button> : <div className="notice">{t("waitFund")}</div>}</>}
              {!["brief_sent", "cancelled", "refunded"].includes(o.status) && <p style={{ margin: "10px 0 16px" }}><Link className="btn v contact" to={`/orders/${o.id}`}><Anim name="chat" size={18} interaction="hover-replay" strokeColor="#fff" /> {t("contactClient")}</Link></p>}
              {o.status === "completed" && (o.rated ? <div className="notice">{t("alreadyRated")}</div> : <ReviewBox reviewRef={"order:" + o.id} who={o.cn} onDone={load} />)}</div></div>
        </article>))}
      {pager}
    </TalentGate>
  );
}

export function Earnings() {
  const { t, ar, money } = useLang(), [rows, setRows] = useState(null), [r, setR] = useState("all");
  useEffect(() => { api.earnings().then(setRows); }, []);
  const days = { m: 30, y: 365, all: 1e5 }[r], list = (rows || []).filter((x) => x.at >= Date.now() - days * 864e5);
  const { items, pager } = usePaged(list, 7, r);
  if (!rows) return <p className="mute">{t("loading")}</p>;
  const sum = (k, paid) => list.filter((x) => paid === undefined || x.paid === paid).reduce((a, x) => a + x[k], 0);
  return (
    <>
      <h1 style={{ marginBottom: 14 }}>{t("nEarn")}</h1>
      <Tabs value={r} onChange={setR} items={[["m", t("last30")], ["y", t("lastYear")], ["all", t("allTime")]]} />
      <div className="kpi"><div className="bx"><span className="mute">{t("paidOut")}</span><h2>{money(sum("net", true))}</h2></div><div className="bx"><span className="mute">{t("held")}</span><h2>{money(sum("net", false))}</h2></div><div className="bx"><span className="mute">{t("commission")}</span><h2>{money(sum("fee"))}</h2></div></div>
      <div className="tw"><table className="tbl"><thead><tr><th>{t("date")}</th><th>{t("order")}</th><th>{t("price")}</th><th>{t("commission")}</th><th>{t("net")}</th><th>{t("status")}</th></tr></thead>
        <tbody>{items.map((x) => <tr key={x.id}><td>{fdate(x.at, ar)}</td><td>#{shortId(x.id)}</td><td>{money(x.gross)}</td><td>{money(x.fee)}</td><td>{money(x.net)}</td><td><Badge kind={x.paid ? "ok" : "warn"}>{x.paid ? t("paidOut") : t("held")}</Badge></td></tr>)}</tbody></table></div>
      {pager}
    </>
  );
}
