import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { CATS } from "../mock/data";
import { useAuth } from "../context/AuthContext";
import { useLang } from "../context/LangContext";
import { useToast } from "../context/ToastContext";
import { useConfirm } from "../context/ConfirmContext";
import { Badge, Tabs, stKind } from "../components/Ui";
import MediaPicker from "../components/MediaPicker";
import CatIcon from "../components/CatIcon";
import { MediaPreview } from "../components/Media";
import Select from "../components/Select";
import { usePaged } from "../components/Pager";
import { fdate } from "../utils";

// Jobs page. A client sees their own posts (My Services), a talent sees the jobs they proposed on or work on (My Jobs). Guests and the admin see all jobs.
export function JobBoard() {
  const { user } = useAuth(), { t, ar, fmt, money } = useLang(), [list, setList] = useState(null), [status, setStatus] = useState("all"), [q, setQ] = useState(""), [cat, setCat] = useState("");
  const mine = !!user && user.role !== "admin", titleKey = user?.role === "client" ? "nMyServices" : user?.role === "talent" ? "nMyJobs" : "nJobs";
  useEffect(() => { api.jobs({ q, cat, status: status === "all" ? "" : status, mine }).then(setList); }, [q, cat, status, mine]);
  const { items, pager } = usePaged(list || [], 7, q + cat + status);
  return (
    <>
      <div className="row sp" style={{ marginBottom: 6 }}><h1>{t(titleKey)}</h1>{user?.role === "client" && <Link className="btn v" to="/jobs/new">{t("nPostJob")}</Link>}</div>
      <p className="mute">{t(user?.role === "client" ? "myJobsSubC" : user?.role === "talent" ? "myJobsSubT" : "jobsSub")}</p>
      <Tabs value={status} onChange={setStatus} items={[["all", t("allSkills")], ["open", t("jstat").open], ["in_progress", t("jstat").in_progress], ...(mine || user?.role === "admin" ? [["disputed", t("jstat").disputed]] : []), ["completed", t("jstat").completed]]} />
      <div className="flt2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("search")} />
        <Select value={cat} onChange={setCat} options={[["", t("skillType")], ...CATS.map((c) => [c[0], ar ? c[3] : c[2], <CatIcon cat={c[0]} size={22} />])]} label={t("skillType")} />
      </div>
      {list && (list.length ? items.map((j) => (
        <Link to={`/jobs/${j.id}`} className="bx job" key={j.id}>
          <div className="row sp"><h3 dir="auto">{j.title}</h3><Badge kind={stKind(j.status)}>{t("jstat")[j.status]}</Badge></div>
          <p dir="auto" className="mute clamp">{j.desc}</p>
          {j.media?.some((m) => m.kind === "image" || m.kind === "video") && <MediaPreview items={j.media} />}
          <div className="row"><b>{t("budgetL")}: {money(j.min)} - {money(j.max)}</b><span className="mute">{fmt(j.n)} {t("proposalsN")}</span><span className="mute">{t("postedOn")} {fdate(j.at, ar)}</span></div>
        </Link>)) : <p className="mute">{t("noJobs")}</p>)}
      {pager}
    </>
  );
}

// Client form to post or edit a job (title, description, category, budget range, attachments).
export function PostJob() {
  const { id } = useParams(), sp = useSearchParams()[0], { t, ar } = useLang(), toast = useToast(), nav = useNavigate();
  const [f, setF] = useState({ title: "", desc: sp.get("desc") || "", cat: sp.get("cat") || "design", min: "", max: "" }), [media, setMedia] = useState([]), [err, setErr] = useState("");
  useEffect(() => { if (id) api.job(id).then((j) => { setF({ title: j.title, desc: j.desc, cat: j.cat, min: j.min, max: j.max }); setMedia(j.media || []); }); }, [id]);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    if (f.title.trim().length < 8) return setErr("errJT"); if (f.desc.trim().length < 30) return setErr("errJD");
    if (!(+f.min > 0) || +f.max < +f.min) return setErr("errBud");
    try { id ? await api.updateJob(id, { ...f, media }) : await api.createJob({ ...f, media }); toast(t("saved")); nav(id ? `/jobs/${id}` : "/jobs"); } catch (x) { setErr(x.message); }
  };
  return (
    <form className="bx" style={{ maxWidth: 680, margin: "0 auto" }} onSubmit={submit} noValidate>
      <h1>{id ? t("editJobT") : t("postJobT")}</h1>
      <div className="fld"><label>{t("jobTitle")}</label><input value={f.title} onChange={set("title")} maxLength={90} /></div>
      <div className="fld"><label>{t("jobCat")}</label><Select value={f.cat} onChange={(v) => setF({ ...f, cat: v })} options={CATS.map((c) => [c[0], ar ? c[3] : c[2], <CatIcon cat={c[0]} size={22} />])} /></div>
      <div className="fld"><label>{t("jobDesc")}</label><textarea value={f.desc} onChange={set("desc")} maxLength={1500} style={{ minHeight: 130 }} /></div>
      <MediaPicker value={media} onChange={setMedia} />
      <div className="row"><div className="fld" style={{ flex: 1 }}><label>{t("budgetMin")} ({t("egp")})</label><input type="number" step="100" min="1" value={f.min} onChange={set("min")} /></div>
        <div className="fld" style={{ flex: 1 }}><label>{t("budgetMax")} ({t("egp")})</label><input type="number" step="100" min="1" value={f.max} onChange={set("max")} /></div></div>
      <p className="err" role="alert">{err && t(err)}</p><button className="btn">{id ? t("saveJob") : t("publishJob")}</button>
    </form>
  );
}

export function MyProposals() {
  const { t, ar, money } = useLang(), toast = useToast(), confirm = useConfirm(), [list, setList] = useState(null);
  const load = () => api.myProposals().then(setList); useEffect(() => { load(); }, []);
  const { items, pager } = usePaged(list || []);
  if (!list) return <p className="mute">{t("loading")}</p>;
  return (
    <>
      <h1 style={{ marginBottom: 14 }}>{t("nProposals")}</h1>
      {!list.length && <p className="mute">{t("noProps")}</p>}
      {items.map((p) => (
        <article className="ord row sp" key={p.id}>
          <div><Link className="lnk" dir="auto" to={`/jobs/${p.job}`}>{p.jobData.title}</Link><p className="mute" style={{ margin: 0 }}>{money(p.price)} · {p.days} {t("days")} · {fdate(p.at, ar)}</p></div>
          <div className="row"><Badge kind={stKind(p.status)}>{t("pstat")[p.status]}</Badge>
            {p.status === "pending" && <button className="btn g" onClick={async () => { if (!(await confirm(t("confirmWithdraw"), { tone: "danger", title: t("withdrawTitle"), ok: t("withdraw") }))) return; await api.withdrawProposal(p.id); toast(t("saved")); load(); }}>{t("withdraw")}</button>}</div>
        </article>))}
      {pager}
    </>
  );
}
