import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../context/AuthContext";
import { useLang } from "../context/LangContext";
import { useToast } from "../context/ToastContext";
import { useConfirm } from "../context/ConfirmContext";
import { Badge, Tabs, stKind } from "../components/Ui";
import Select from "../components/Select";
import { usePaged } from "../components/Pager";
import { fdate, shortId } from "../utils";
import Anim from "../components/Anim";

export function TicketList() {
  const { user } = useAuth(), { t, ar } = useLang(), [list, setList] = useState(null), [f, setF] = useState("all"), admin = user.role === "admin";
  useEffect(() => { api.tickets().then(setList); }, []);
  const rows = (list || []).filter((x) => f === "all" || x.status === f), { items, pager } = usePaged(rows, admin ? 15 : 7, f);
  if (!list) return <p className="mute">{t("loading")}</p>;
  return (
    <>
      <div className="row sp" style={{ marginBottom: 14 }}><h1>{t("nTickets")}</h1>{!admin && <Link className="btn" to="/tickets/new">{t("newTicket")}</Link>}</div>
      <Tabs value={f} onChange={setF} items={[["all", t("all")], ["open", t("tst").open], ["in_progress", t("tst").in_progress], ["closed", t("tst").closed]]} />
      {rows.length ? <div className="tw"><table className="tbl"><thead><tr><th>#</th><th>{t("subject")}</th>{admin && <th>{t("by")}</th>}<th>{t("type")}</th><th>{t("status")}</th><th>{t("updated")}</th></tr></thead>
        <tbody>{items.map((x) => <tr key={x.id}><td>{x.id}</td><td><Link className="lnk" dir="auto" to={`/tickets/${x.id}`}>{x.subject}</Link></td>{admin && <td>{x.bn}</td>}<td>{t("ttype")[x.type]}</td><td><Badge kind={stKind(x.status)}>{t("tst")[x.status]}</Badge></td><td>{fdate(x.upd, ar)}</td></tr>)}</tbody></table></div>
        : <p className="mute">{t("noTickets")}</p>}
      {pager}
    </>
  );
}

// A ticket is either a support request, or a Conference Chat: a dispute chat with the client, the talent and the admin together.
export function TicketNew() {
  const { t } = useLang(), nav = useNavigate(), toast = useToast(), [p] = useSearchParams();
  const [type, setType] = useState(p.get("type") || "support"), [ref, setRef] = useState(p.get("ref") || ""), [opts, setOpts] = useState([]), [err, setErr] = useState("");
  useEffect(() => { Promise.all([api.jobs({ mine: true }), api.orders()]).then(([j, o]) => setOpts([...j.map((x) => ["job:" + x.id, `${t("nJobs")} #${x.id}: ${x.title}`]), ...o.map((x) => ["order:" + x.id, `${t("order")} #${x.id}`])])); }, []);
  const submit = async (e) => {
    e.preventDefault(); const f = e.target;
    if (type === "conference" && !ref) return setErr("needOrder"); if (!f.subject.value.trim() || !f.text.value.trim()) return setErr("needText");
    try { const tk = await api.createTicket({ type, subject: f.subject.value.trim(), text: f.text.value.trim(), ...(type === "conference" && ref ? { ref } : {}) }); toast(t("ticketSent")); nav(`/tickets/${tk.id}`); } catch (x) { setErr(x.message); }
  };
  return (
    <form className="frm bx" style={{ maxWidth: 560 }} onSubmit={submit}>
      <h1>{t("newTicket")}</h1>
      <div className="fld"><label>{t("type")}</label><Select value={type} onChange={setType} options={Object.entries(t("ttype"))} /></div>
      {type === "conference" && <><div className="fld"><label>{t("relOrder")}</label><Select value={ref} onChange={setRef} options={opts} placeholder="-" /></div><div className="notice">{t("confNote")}</div></>}
      <div className="fld"><label>{t("subject")}</label><input name="subject" maxLength={120} /></div>
      <div className="fld"><label>{t("message")}</label><textarea name="text" maxLength={1000} /></div>
      <p className="err" role="alert">{err && t(err)}</p><button className="btn">{t("send")}</button>
    </form>
  );
}

export function TicketView() {
  const { id } = useParams(), { user } = useAuth(), { t, ar, money } = useLang(), toast = useToast(), confirm = useConfirm(), [tk, setTk] = useState(null), [err, setErr] = useState("");
  const load = () => api.ticket(id).then(setTk); useEffect(() => { load(); }, [id]);
  const admin = user.role === "admin";
  const run = async (fn, msg) => { try { await fn(); setErr(""); if (msg) toast(t(msg)); load(); } catch (x) { setErr(x.message); } };
  if (!tk) return <p className="mute">{t("loading")}</p>;
  const closed = tk.status === "closed";
  return (
    <div style={{ maxWidth: 720 }}>
      <div className="row sp"><h1 dir="auto">#{shortId(tk.id)} {tk.subject}</h1><Badge kind={stKind(tk.status)}>{t("tst")[tk.status]}</Badge></div>
      <p className="mute">{t("ttype")[tk.type]} · {tk.bn} · {fdate(tk.at, ar)}{tk.ref && <> · <Link className="lnk" to={tk.ref.startsWith("job") ? `/jobs/${tk.ref.split(":")[1]}` : `/orders/${tk.ref.split(":")[1]}`}>{t("relOrder")}</Link></>}</p>
      {tk.type === "conference" && <div className="notice"><Anim name="group" size={18} interaction="hover-replay" /> {t("confMembers")}</div>}
      {admin && tk.dispute?.status === "disputed" && <div className="bx" style={{ margin: "12px 0" }}>
        <h3 style={{ marginTop: 0 }}>{t("resolveT")}</h3>
        <p className="mute" style={{ margin: "0 0 10px" }}>{t("payAmount")}: <b>{money(tk.dispute.paid)}</b> · {t("holdUntil")} <b>{fdate(tk.dispute.hold, ar)}</b></p>
        <div className="row">{[["release", "rRelease"], ["refund", "rRefund"], ["split", "rSplit"]].map(([d, k]) => <button key={d} className="btn g" disabled={Date.now() < tk.dispute.hold} onClick={async () => { if (!(await confirm(t(k) + "?"))) return; const oid = tk.ref.split(":")[1]; await run(async () => { await (tk.ref.startsWith("job") ? api.resolveDispute(oid, d) : api.resolveOrderDispute(oid, d)); await api.reply(id, t("resolveT") + ": " + t(k)); await api.setStatus(id, "closed"); }, "saved"); }}>{t(k)}</button>)}</div>
        {Date.now() < tk.dispute.hold && <p className="mute" style={{ margin: "8px 0 0", fontSize: ".85rem" }}>{t("holdLocked")}</p>}
      </div>}
      <div className="msgs">{tk.msgs.map((m, i) => <div key={i} className={"msg" + (m.f === user.role ? " me" : "")}><small>{m.n} · {t("role_" + m.f)} · {fdate(m.at, ar)}</small>{m.text}</div>)}</div>
      {admin && !closed && <div className="row" style={{ margin: "12px 0" }}>
        <Select value={tk.status} options={Object.entries(t("tst"))} onChange={async (v) => { if (v === "closed" && !(await confirm(t("confirmClose")))) return; run(() => api.setStatus(id, v), "saved"); }} /></div>}
      {closed ? <div className="notice">{t("closedNote")} <Link className="btn" to={`/tickets/new?type=${tk.type}${tk.ref ? "&ref=" + tk.ref : ""}`}>{t("newTicket")}</Link></div>
        : <form className="row" style={{ alignItems: "flex-start" }} onSubmit={(e) => { e.preventDefault(); const f = e.target; if (!f.text.value.trim()) return; run(() => api.reply(id, f.text.value.trim())).then(() => f.reset()); }}>
          <textarea name="text" style={{ flex: 1 }} placeholder={t("message")} /><button className="btn">{t("send")}</button></form>}
      <p className="err" role="alert">{err && t(err)}</p>
    </div>
  );
}
