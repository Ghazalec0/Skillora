import { createContext, useContext, useEffect, useState } from "react";
import { L } from "../i18n/translations";
import { LS } from "../utils";

const Ctx = createContext(null);
export const useLang = () => useContext(Ctx);

export function LangProvider({ children }) {
  const [lang, setLang] = useState(() => LS.get("lang", "en"));
  // Changing language flips the whole page direction (RTL for Arabic)
  useEffect(() => { LS.set("lang", lang); document.documentElement.lang = lang; document.documentElement.dir = lang === "ar" ? "rtl" : "ltr"; document.title = lang === "ar" ? "اسكيلورا | سوق المهارات الموثوق" : "Skillora | Trusted Skills Marketplace"; }, [lang]);
  const ar = lang === "ar";
  const v = { lang, setLang, ar, t: (k) => L[lang][k] ?? (lang === "ar" && typeof k === "string" && /[A-Za-z]{3,} [A-Za-z]/.test(k) && !/[\u0600-\u06FF]/.test(k) ? L.ar.errGeneric : k), // The server sends every title and name in both languages, the page shows the one it is in. (Text that has no translation keeps its original words.) shown in that language
    pick: (o) => (ar ? o.ar : o.en), nm: (o) => (ar ? o.na : o.n),
    fmt: (n) => Number(n).toLocaleString(ar ? "ar-EG" : "en-US"), money: (n) => Number(n).toLocaleString(ar ? "ar-EG" : "en-US") + " " + L[lang].egp };
  return <Ctx.Provider value={v}>{children}</Ctx.Provider>;
}
