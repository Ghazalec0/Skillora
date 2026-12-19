import { useLang } from "../context/LangContext";
import { useTheme } from "../context/ThemeContext";
import { Link } from "react-router-dom";
import logo from "../assets/logo.png";

const ICON = {
  shield: <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3 4 6v6c0 4.5 3.2 7.8 8 9 4.8-1.2 8-4.5 8-9V6l-8-3Z" /><path d="m9 12 2 2 4-4" /></svg>,
  user: <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.6-3.6 3.1-5.5 6.5-5.5s5.9 1.9 6.5 5.5" /><path d="m17 11 2 2 3-3.5" /></svg>,
  sun: <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>,
  moon: <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M21 13a8.5 8.5 0 1 1-10-10 7 7 0 0 0 10 10Z" /></svg>,
};

// The login / register / verify / forgot pages: no site header, one centered card.
// Left: the brand and a short welcome. Right: the form (children). Only the language and theme buttons stay in the corner.
export default function AuthStage({ children }) {
  const { ar, setLang, t } = useLang(), { dark, toggle } = useTheme();
  return (
    <div className="stage auth-stage">
      <div className="auth-tools">
        <button type="button" className="auth-chip" onClick={() => setLang(ar ? "en" : "ar")} aria-label={t("aLang")}>{ar ? "English" : "العربية"}</button>
        <button type="button" className="auth-chip sq" onClick={toggle} aria-label={dark ? t("lightMode") : t("darkMode")} title={dark ? t("lightMode") : t("darkMode")}>{dark ? ICON.sun : ICON.moon}</button>
      </div>
      <div className="auth-card">
        <section className="auth-side">
          <Link to="/" className="auth-brand"><img src={logo} alt="" /><span className={ar ? "logo-ar" : ""}>{ar ? "اسكيلورا" : "Skillora"}</span></Link>
          <div>
            <h2 className="auth-hero">{t("authHero1")} <em>{t("authHero2")}</em></h2>
            <p className="auth-sub">{t("authSub")}</p>
          </div>
          <div className="auth-facts"><span>{ICON.shield}{t("authF1")}</span><span>{ICON.user}{t("authF2")}</span></div>
        </section>
        <section className="auth-main">{children}</section>
      </div>
    </div>
  );
}
