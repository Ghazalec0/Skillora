import { Link } from "react-router-dom";
import { CATS } from "../mock/data";
import { useLang } from "../context/LangContext";
import { useAuth } from "../context/AuthContext";
import { SUPPORT_WHATSAPP } from "../utils";
import Anim from "./Anim";
import logo from "../assets/logo.png";

// Shared footer: brand, quick links, skills, contact and a trust strip.
export default function Footer() {
  const { t, ar } = useLang(), { user } = useAuth(), year = new Date().getFullYear();
  return (
    <footer className="ft">
      <div className="ft-trust">
        {[["lock", "ftT1"], ["card", "ftT2"], ["done", "ftT3"]].map(([i, k]) => <span key={k}><Anim name={i} size={22} interaction="hover-replay" strokeColor="currentColor" />{t(k)}</span>)}
      </div>
      <div className="ft-grid">
        <div className="ft-brand">
          <Link to="/" className="logo"><img className="logo-img" src={logo} alt="" /><span className={ar ? "logo-ar" : ""}>{ar ? "اسكيلورا" : "Skillora"}</span></Link>
          <p>{t("ftTag")}</p>
        </div>
        <div><h4>{t("ftPlatform")}</h4>
          <Link to="/explore">{t("explore")}</Link>{!user && <><Link to="/login">{t("login")}</Link><Link to="/register">{t("signup")}</Link></>}</div>
        <div><h4>{t("ftSkills")}</h4>{CATS.slice(0, 5).map((c) => <Link key={c[0]} to={`/explore?category=${c[0]}`}>{ar ? c[3] : c[2]}</Link>)}</div>
        <div><h4>{t("ftContact")}</h4>
          <a href={`https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(t("waText"))}`} target="_blank" rel="noopener noreferrer">{t("waBtn")}</a>
          <a href="mailto:support@skillora.com">support@skillora.com</a></div>
      </div>
      <div className="ft-bar"><span>© {year} {ar ? "اسكيلورا" : "Skillora"}. {t("ftRights")}</span><span>{t("ftMade")}</span></div>
    </footer>
  );
}
