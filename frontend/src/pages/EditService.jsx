import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import { CATS } from "../mock/data";
import { useLang } from "../context/LangContext";
import { useToast } from "../context/ToastContext";
import MediaPicker from "../components/MediaPicker";

// Edit a service post. Allowed for the talent who owns it and for the admin (the API checks this again).
export default function EditService() {
  const { id } = useParams(), { t, ar } = useLang(), toast = useToast(), nav = useNavigate();
  const [f, setF] = useState(null), [media, setMedia] = useState([]), [err, setErr] = useState("");
  useEffect(() => { api.service(id).then((s) => { setF({ en: s.en, ar: s.ar, cat: s.cat, price: s.price, desc: s.desc || "" }); setMedia(s.media || []); }); }, [id]);
  if (!f) return <p className="mute">{t("loading")}</p>;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const submit = async (e) => {
    e.preventDefault(); if (!f.en.trim() || !(+f.price > 0)) return setErr("needText");
    try { await api.updateService(id, { ...f, ar: f.en, media }); toast(t("saved")); nav(`/service/${id}`); } catch (x) { setErr(x.message); }
  };
  return (
    <form className="frm bx" style={{ maxWidth: 560 }} onSubmit={submit} noValidate>
      <h1>{t("editService")}</h1>
      <div className="fld"><label>{t("titleL")}</label><input value={f.en} onChange={set("en")} maxLength={90} /></div>
      <div className="fld"><label>{t("descL")}</label><textarea value={f.desc} onChange={set("desc")} maxLength={1500} /></div>
      <div className="fld"><label>{t("category")}</label><select value={f.cat} onChange={set("cat")}>{CATS.map((c) => <option key={c[0]} value={c[0]}>{ar ? c[3] : c[2]}</option>)}</select></div>
      <div className="fld"><label>{t("price")} ({t("egp")})</label><input type="number" step="100" min="1" value={f.price} onChange={set("price")} /></div>
      <MediaPicker value={media} onChange={setMedia} />
      <p className="err" role="alert">{err && t(err)}</p><button className="btn">{t("saveService")}</button>
    </form>
  );
}
