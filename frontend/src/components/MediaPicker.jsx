import { useRef, useState } from "react";
import { useLang } from "../context/LangContext";
import { readFile, compressImage } from "../utils";
import Anim from "./Anim";

// Attach photos, videos or documents to a post. Files are checked here (type and size); the backend must check them again.
const LIMIT_MB = { image: 10, video: 10, file: 5 };
const kindOf = (f) => (f.type.startsWith("image/") ? "image" : f.type.startsWith("video/") ? "video" : "file");

export default function MediaPicker({ value, onChange }) {
  const { t } = useLang(), [err, setErr] = useState(""), ref = useRef();
  const add = async (e) => {
    const picked = [...e.target.files]; e.target.value = ""; setErr("");
    const out = [...value];
    for (const f of picked) {
      const k = kindOf(f);
      if (out.length >= 4) return setErr("errMediaMax");
      if (k === "video" && !/mp4|webm/.test(f.type)) return setErr("errMediaType");
      if (k === "file" && !/pdf|msword|officedocument|text\/plain/.test(f.type)) return setErr("errMediaType");
      if (f.size > LIMIT_MB[k] * 1048576) return setErr("errMediaSize");
      out.push({ kind: k, name: f.name, url: k === "image" ? await compressImage(f) : await readFile(f) });
    }
    onChange(out);
  };
  return (
    <div className="fld"><label>{t("attach")}</label>
      <div className="row"><button type="button" className="btn g" onClick={() => ref.current.click()}>{t("addMedia")}</button><span className="mute" style={{ fontSize: ".85rem" }}>{t("mediaHint")}</span>
        <input ref={ref} type="file" hidden multiple accept="image/*,video/mp4,video/webm,.pdf,.doc,.docx,.txt" onChange={add} /></div>
      {err && <p className="err" role="alert">{t(err)}</p>}
      <div className="mp">{value.map((m, i) => (
        <div className="mp-i" key={i}>
          {m.kind === "image" ? <img src={m.url} alt="" /> : m.kind === "video" ? <video autoPlay muted loop playsInline preload="auto" src={m.url} /> : <span className="mp-f"><Anim name="file" size={18} interaction="hover-replay" /> {m.name}</span>}
          <button type="button" aria-label={t("remove")} onClick={() => onChange(value.filter((_, j) => j !== i))}><Anim name="close" size={16} interaction="hover-replay" strokeColor="currentColor" /></button>
        </div>))}</div>
    </div>
  );
}


