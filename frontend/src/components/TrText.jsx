import { useState } from "react";
import { api } from "../api";
import { useLang } from "../context/LangContext";

// Any text that is written in the other language of the page gets a "View translation" link (like LinkedIn).
// One click translates it, another click on "View original" brings the original text back.
const letters = (s) => (s.match(/[A-Za-z\u0600-\u06FF]/g) || []).length;
const isArabicText = (s) => (s.match(/[\u0600-\u06FF]/g) || []).length / Math.max(1, letters(s)) > 0.5;
export const needsTranslation = (text, ar) => !!text && letters(text) >= 3 && isArabicText(text) !== ar;

const cache = new Map(); // the same text is asked only once

export function useTranslation(text) {
  const { ar } = useLang(), key = (ar ? "ar:" : "en:") + text;
  const [shown, setShown] = useState(false), [busy, setBusy] = useState(false), [failed, setFailed] = useState(false);
  const can = needsTranslation(text, ar);
  const toggle = async () => {
    if (shown) return setShown(false);
    if (cache.has(key)) return setShown(true);
    setBusy(true); setFailed(false);
    try {
      const r = await api.translate(text);
      if (r?.text) { cache.set(key, r.text); setShown(true); } else setFailed(true);
    } catch { setFailed(true); } finally { setBusy(false); }
  };
  return { can, shown, busy, failed, toggle, translated: cache.get(key) };
}

export function TrButton({ tr }) {
  const { t } = useLang();
  if (!tr.can) return null;
  return (
    <span className="tr-row">
      <button type="button" className="lnk tr-btn" disabled={tr.busy} onClick={tr.toggle}>{tr.busy ? "…" : tr.shown ? t("trOrig") : t("trView")}</button>
      {tr.failed && <small className="mute"> {t("trFail")}</small>}
    </span>
  );
}

// <TrText text={...} /> renders the text (a paragraph by default) and, when it needs it, the translation link under it
export default function TrText({ text, as: Tag = "p", className, style, prefix }) {
  const { t } = useLang(), tr = useTranslation(text || "");
  if (!text) return null;
  return (
    <>
      <Tag dir="auto" className={className} style={style}>{prefix}{tr.shown && tr.translated ? tr.translated : text}</Tag>
      {tr.shown && tr.translated && <small className="mute tr-note">{t("translated")}</small>}
      <TrButton tr={tr} />
    </>
  );
}
