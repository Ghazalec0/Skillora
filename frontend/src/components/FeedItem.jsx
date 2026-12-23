import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import { CATS } from "../mock/data";
import { useAuth } from "../context/AuthContext";
import { useLang } from "../context/LangContext";
import { useToast } from "../context/ToastContext";
import { useConfirm } from "../context/ConfirmContext";
import { Badge, stKind } from "./Ui";
import Media from "./Media";
import Stars from "./Stars";
import { fdate, isArabic } from "../utils";
import CatIcon from "./CatIcon";

// One post: either a client's need (a job with a budget range) or a talent's offer (a service with a starting price).
// The author and the admin can edit or delete it. The name opens the author's profile. Posts in another language can be translated.
export default function FeedItem({ item: i, onChange }) {
  const { user } = useAuth(), { t, ar, nm, pick, fmt, money } = useLang(), toast = useToast(), confirm = useConfirm();
  const [tr, setTr] = useState(null), [showTr, setShowTr] = useState(false), [busy, setBusy] = useState(false);
  const need = i.kind === "need", admin = user?.role === "admin", mine = !!user && user.email === i.by;
  const canEdit = need ? (mine && i.status === "open") || (admin && ["open", "completed", "cancelled"].includes(i.status)) : mine || admin;
  const cat = CATS.find((c) => c[0] === i.cat), name = (need ? i.name : nm(i)) || i.name || "";
  const title = i.title || (need ? "" : pick(i)), body = i.text; // the post as its author wrote it; "View translation" translates it
  const canTr = isArabic(title + body) !== ar && !!(title || body);
  const profile = mine ? "/profile" : `/u/${encodeURIComponent(i.by)}`;
  // A need that is no longer open is "reserved" (someone is already working on it, or it is finished): only its owner and the admin open it
  const locked = need && i.status !== "open" && !mine && !admin;
  const lockClick = (e) => { e.preventDefault(); toast(t(i.status === "completed" ? "postDone" : "postReserved")); };
  const del = async () => {
    if (!(await confirm(t(need ? "confirmDelJob" : "confirmDel"), { tone: "danger" }))) return;
    try { need ? await api.deleteJob(i.id) : await api.deleteService(i.id); toast(t("saved")); onChange?.(); } catch (x) { toast(t(x.message)); }
  };
  const translate = async () => {
    if (tr) return setShowTr(!showTr);
    setBusy(true);
    try {
      const [a, b] = await Promise.all([api.translate(title), body ? api.translate(body) : { text: "" }]);
      if (!a.text && !b.text) toast(t("trFail")); else { setTr({ title: a.text || title, body: b.text || body }); setShowTr(true); }
    } finally { setBusy(false); }
  };
  return (
    <article className={"bx post " + (need ? "need" : "offer") + (i.hiddenByBan ? " hidden-ban" : "")}>
      <div className="row sp">
        <div className="row"><Link to={profile} className="av" style={{ width: 42, height: 42, fontSize: "1.05rem" }} aria-label={name}>{i.av ? <img src={i.av} alt="" /> : name[0]}</Link>
          <div><Link to={profile} className="pname"><b>{name}</b></Link>
            <div className="row" style={{ gap: 8 }}>{i.rate.count ? <Stars v={i.rate.avg} n={i.rate.count} /> : <Badge>{t(need ? "newClient" : "newTalent")}</Badge>}<span className="mute" style={{ fontSize: ".8rem" }}>{fdate(i.at, ar)}{i.edited && ` · ${t("editedL")}`}</span></div></div></div>
        <div className="row">{i.hiddenByBan && <Badge kind="bad">{t("hiddenBan")}</Badge>}<span className={"tag " + (need ? "t-need" : "t-offer")}>{t(need ? "lookingFor" : "offering")}</span>
          {canEdit && <><Link className="lnk" to={need ? `/jobs/${i.id}/edit` : `/talent/services/${i.id}/edit`}>{t("editJob")}</Link><button type="button" className="lnk" onClick={del}>{t("deleteJob")}</button></>}</div>
      </div>
      <h3 dir="auto" style={{ margin: "12px 0 4px" }}><Link to={need ? `/jobs/${i.id}` : `/service/${i.id}`} onClick={locked ? lockClick : undefined}>{title}</Link></h3>
      {body && <p dir="auto" className="clamp" style={{ margin: "0 0 8px" }}>{body}</p>}
      {showTr && tr && <div className="notice tr-box" dir="auto"><small className="mute">{t("translated")}</small><h4 style={{ margin: "4px 0" }}>{tr.title}</h4>{tr.body && <p style={{ margin: 0 }}>{tr.body}</p>}</div>}
      {canTr && <button type="button" className="lnk" disabled={busy} onClick={translate}>{busy ? "…" : showTr ? t("trOrig") : t("trView")}</button>}
      {locked && <p className="reserved-note" role="note"><svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>{t(i.status === "completed" ? "postDone" : "postReserved")}</p>}
      <Media items={i.media} />
      <div className="row sp" style={{ marginTop: 12 }}>
        <div className="row"><span className={"chip" + (locked ? " locked" : "")} {...(locked ? { role: "button", tabIndex: 0, onClick: lockClick, onKeyDown: (e) => { if (e.key === "Enter") lockClick(e); } } : {})}>{cat ? <><CatIcon cat={cat[0]} size={18} loop={false} hover /> {ar ? cat[3] : cat[2]}</> : i.cat}</span>
          <b className="price">{need ? `${money(i.min)} - ${money(i.max)}` : `${t("startingFrom")} ${money(i.price)}`}</b></div>
        <div className="row"><span className="mute">{need ? `${fmt(i.n)} ${t("proposalsN")}` : `${fmt(i.views)} ${t("views")}`}</span>
          {need && <Badge kind={stKind(i.status)}>{t("jstat")[i.status]}</Badge>}
          {need && i.status === "open" && user?.role === "talent" && <Link className="btn v" to={`/jobs/${i.id}`}>{t("sendProp")}</Link>}
          {!need && <Link className="btn g" to={`/service/${i.id}`}>{t("viewSkill")}</Link>}</div>
      </div>
    </article>
  );
}
