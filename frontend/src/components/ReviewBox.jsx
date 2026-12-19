import { useState } from "react";
import { api } from "../api";
import { useLang } from "../context/LangContext";
import { useToast } from "../context/ToastContext";
import Anim from "./Anim";

// After a job or order is completed, each side rates the other once.
export default function ReviewBox({ reviewRef, who, onDone }) {
  const { t } = useLang(), toast = useToast(), [r, setR] = useState(5), [err, setErr] = useState("");
  const submit = async (e) => {
    e.preventDefault();
    try { await api.rate(reviewRef, { rating: r, text: e.target.text.value.trim() }); toast(t("reviewSent")); onDone?.(); } catch (x) { setErr(x.message); }
  };
  return (
    <form className="bx v" onSubmit={submit}>
      <h3>{t("rateT")} {who}</h3>
      <div role="radiogroup" aria-label={t("rating")}>{[1, 2, 3, 4, 5].map((n) => <button type="button" key={n} aria-label={`${n}`} aria-checked={n === r} role="radio" className="star" onClick={() => setR(n)}><Anim name="star" size={28} interaction="click-toggle" active={n <= r} strokeColor="#f5a623" fillColor="#f5a623" /></button>)}</div>
      <textarea name="text" placeholder={t("reviewPh")} maxLength={500} />
      <p className="err" role="alert">{err && t(err)}</p><button className="btn v">{t("sendReview")}</button>
    </form>
  );
}
