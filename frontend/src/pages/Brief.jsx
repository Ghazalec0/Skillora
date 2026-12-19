import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import { useLang } from "../context/LangContext";
import { useToast } from "../context/ToastContext";

// Step 1 of ordering: describe the job and send the brief. NO payment here. Payment happens later, after the talent accepts.
export default function Brief() {
  const { id } = useParams(), { t, ar, pick } = useLang(), toast = useToast(), nav = useNavigate();
  const [s, setS] = useState(null), [text, setText] = useState(""), [brief, setBrief] = useState(false), [err, setErr] = useState("");
  useEffect(() => { api.service(id).then(setS); }, [id]);
  const send = async () => {
    if (text.trim().length < 10) return setErr("errBrief");
    try { await api.createOrder(id, text.trim()); toast(t("briefSent")); nav("/orders"); } catch (x) { setErr(x.message); }
  };
  if (!s) return <p className="mute">{t("loading")}</p>;
  return (
    <div className="frm bx" style={{ maxWidth: 560 }}>
      <h1>{pick(s)}</h1>
      <div className="fld"><label>{t("brT")}</label>
        <textarea value={text} onChange={(e) => { setText(e.target.value); setBrief(false); }} placeholder={ar ? "عايز لوجو شبابي لبراند برجر، ألوان نارية ومجنونة" : "I want a cool logo for a youth burger brand, crazy bright colors"} /></div>
      <button className="btn v" disabled={!text.trim()} onClick={() => setBrief(true)}>{t("brB")}</button>
      {brief && (
        <div className="notice"><span className="pill">{t("brD")}</span>
          <p><b>{t("bs")}:</b> {text}</p><b>{t("bd")}:</b><ul>{t("bdl").map((x) => <li key={x}>{x}</li>)}</ul>
          <p><b>{t("bst")}:</b> {t("bsy")}</p><p><b>{t("btl")}:</b> {t("bdy")}</p>
        </div>)}
      <p className="err" role="alert">{err && t(err)}</p>
      <button className="btn" disabled={!text.trim()} onClick={send}>{t("briefSend")}</button>
    </div>
  );
}
