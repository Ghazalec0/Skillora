import { useState } from "react";
import { api } from "../api";
import { CATS } from "../mock/data";
import { useAuth } from "../context/AuthContext";
import { useLang } from "../context/LangContext";
import { useToast } from "../context/ToastContext";
import MediaPicker from "./MediaPicker";
import Select from "./Select";
import Anim from "./Anim";

// Create a post. A client posts a need with a budget range (it becomes a job that talents can send proposals to).
// A talent posts an offer (a service with a starting price). Both can attach photos, videos or documents.
export default function Composer({ onDone, init }) {
  const { user } = useAuth(), { t, ar } = useLang(), toast = useToast(), client = user.role === "client";
  const [open, setOpen] = useState(!!init), [f, setF] = useState({ title: "", text: init?.desc || "", cat: init?.cat || "design", a: "", b: "" }), [media, setMedia] = useState([]), [err, setErr] = useState("");
  if (!client && user.tstatus !== "approved") return <div className="notice">{t("gateMsg")}</div>;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault();
    try {
      if (client) {
        if (f.text.trim().length < 30) return setErr("errJD"); if (!(+f.a > 0) || +f.b < +f.a) return setErr("errBud");
        await api.createJob({ title: f.title.trim() || f.text.trim().slice(0, 70), desc: f.text.trim(), cat: f.cat, min: f.a, max: f.b, media });
      } else {
        if (f.title.trim().length < 5) return setErr("errTitle"); if (!(+f.a > 0)) return setErr("needText");
        await api.createService({ cat: f.cat, en: f.title.trim(), ar: f.title.trim(), price: f.a, desc: f.text.trim(), media });
      }
      toast(t("saved")); setF({ title: "", text: "", cat: "design", a: "", b: "" }); setMedia([]); setErr(""); setOpen(false); onDone();
    } catch (x) { setErr(x.message); }
  };
  if (!open) return <button className="bx composer-open" onClick={() => setOpen(true)}>{t(client ? "composeNeed" : "composeOffer")}</button>;
  return (
    <form className="bx v" onSubmit={submit} noValidate>
      <div className="fld"><label>{t(client ? "jobTitle" : "titleL")}</label><input value={f.title} onChange={set("title")} maxLength={90} /></div>
      <div className="fld"><label>{t(client ? "jobDesc" : "descL")}</label><textarea value={f.text} onChange={set("text")} maxLength={1500} /></div>
      <div className="row"><div className="fld" style={{ flex: 1 }}><label>{t("jobCat")}</label><Select value={f.cat} onChange={(v) => setF({ ...f, cat: v })} options={CATS.map((c) => [c[0], ar ? c[3] : c[2]])} /></div>
        <div className="fld" style={{ flex: 1 }}><label>{t(client ? "budgetMin" : "startingFrom")} ({t("egp")})</label><input type="number" step="100" min="1" value={f.a} onChange={set("a")} /></div>
        {client && <div className="fld" style={{ flex: 1 }}><label>{t("budgetMax")} ({t("egp")})</label><input type="number" step="100" min="1" value={f.b} onChange={set("b")} /></div>}</div>
      <MediaPicker value={media} onChange={setMedia} />
      <p className="err" role="alert">{err && t(err)}</p>
      <div className="row"><button className="btn">{t("postIt")}</button><button type="button" className="btn g" aria-label={t("aClose")} onClick={() => setOpen(false)}><Anim name="close" size={20} interaction="hover-replay" strokeColor="currentColor" /></button></div>
    </form>
  );
}
