import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useLang } from "../context/LangContext";
import { useTheme } from "../context/ThemeContext";
import { Avatar } from "./Ui";
import Anim from "./Anim";
import logo from "../assets/logo.png";

// Links per role (visitors see no links at all, only login / sign up; the admin starts with the Dashboard and has no Explore)
const NAV = {
  guest: [],
  client: [["/explore", "explore"], ["/timeline", "nTimeline"], ["/jobs", "nMyServices"], ["/orders", "orders"], ["/tickets", "nTickets"], ["/advisor", "nAdvisor"]],
  talent: [["/explore", "explore"], ["/timeline", "nTimeline"], ["/jobs", "nMyJobs"], ["/talent/clients", "nClients"], ["/tickets", "nTickets"], ["/advisor", "nAdvisor"]],
  admin: [["/admin", "nDash"], ["/explore?view=videos", "gallery"], ["/timeline", "nTimeline"], ["/jobs", "nJobs"], ["/admin/orders", "nAllOrders"], ["/admin/talents", "nApps"], ["/admin/users", "nUsers"], ["/admin/categories", "nCats"], ["/tickets", "nTickets"], ["/advisor", "nAdvisor"]],
};
const SUN = <svg className="swap-on" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M5.64,17l-.71.71a1,1,0,0,0,0,1.41,1,1,0,0,0,1.41,0l.71-.71A1,1,0,0,0,5.64,17ZM5,12a1,1,0,0,0-1-1H3a1,1,0,0,0,0,2H4A1,1,0,0,0,5,12Zm7-7a1,1,0,0,0,1-1V3a1,1,0,0,0-2,0V4A1,1,0,0,0,12,5ZM5.64,7.05a1,1,0,0,0,.7.29,1,1,0,0,0,.71-.29,1,1,0,0,0,0-1.41l-.71-.71A1,1,0,0,0,4.93,6.34Zm12,.29a1,1,0,0,0,.7-.29l.71-.71a1,1,0,1,0-1.41-1.41L17,5.64a1,1,0,0,0,0,1.41A1,1,0,0,0,17.66,7.34ZM21,11H20a1,1,0,0,0,0,2h1a1,1,0,0,0,0-2Zm-9,8a1,1,0,0,0-1,1v1a1,1,0,0,0,2,0V20A1,1,0,0,0,12,19ZM18.36,17A1,1,0,0,0,17,18.36l.71.71a1,1,0,0,0,1.41,0,1,1,0,0,0,0-1.41ZM12,6.5A5.5,5.5,0,1,0,17.5,12,5.51,5.51,0,0,0,12,6.5Zm0,9A3.5,3.5,0,1,1,15.5,12,3.5,3.5,0,0,1,12,15.5Z" /></svg>;
const MOON = <svg className="swap-off" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M21.64,13a1,1,0,0,0-1.05-.14,8.05,8.05,0,0,1-3.37.73A8.15,8.15,0,0,1,9.08,5.49a8.59,8.59,0,0,1,.25-2A1,1,0,0,0,8,2.36,10.14,10.14,0,1,0,22,14.05,1,1,0,0,0,21.64,13Zm-9.5,6.69A8.14,8.14,0,0,1,7.08,5.22v.27A10.15,10.15,0,0,0,17.22,15.63a9.79,9.79,0,0,0,2.1-.22A8.11,8.11,0,0,1,12.14,19.73Z" /></svg>;


export default function Navbar() {
  const { user, logout } = useAuth(), { t, ar, setLang } = useLang(), { toggle, dark } = useTheme();
  // Small screens (tablet, phone): the tabs collapse into a dropdown opened by the menu button
  const [open, setOpen] = useState(false), loc = useLocation(), nav = useNavigate(), hd = useRef();
  // Transparent at the top of the home page, a blurred glass bar once the page is scrolled
  const [scrolled, setScrolled] = useState(false), home = loc.pathname === "/";
  useEffect(() => { const f = () => setScrolled(window.scrollY > 24); f(); addEventListener("scroll", f, { passive: true }); return () => removeEventListener("scroll", f); }, []);
  useEffect(() => setOpen(false), [loc.pathname]);
  useEffect(() => { const k = (e) => e.key === "Escape" && setOpen(false); addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, []);
  // The page content always starts under the header, whatever its height (one row, two rows, phone)
  useLayoutEffect(() => {
    const el = hd.current; if (!el) return;
    const set = () => document.documentElement.style.setProperty("--hh", el.offsetHeight + "px");
    set(); if (typeof ResizeObserver === "undefined") return; const ro = new ResizeObserver(set); ro.observe(el); return () => ro.disconnect();
  }, []);
  const label = dark ? t("lightMode") : t("darkMode"), links = NAV[user?.role || "guest"], two = links.length > 3, admin = user?.role === "admin";
  const cls = ({ isActive }) => (isActive ? "on" : "");
  return (
    <header ref={hd} className={"sh" + (two ? " two" : "") + (admin ? " admin" : "") + (scrolled ? " scrolled" : "") + (home && !scrolled ? " over" : "")}>
      <div className="sh-in">
        <Link to={user?.role === "admin" ? "/admin" : "/"} className="logo"><img className="logo-img" src={logo} alt="" /><span className={ar ? "logo-ar" : ""}>{ar ? "اسكيلورا" : "Skillora"}</span></Link>
        <nav id="main-nav" className={"sh-nav" + (open ? " open" : "")} aria-label={t("aMain")}>
          {links.map(([to, k]) => <NavLink key={to} to={to} end={to === "/admin"} className={cls}>{t(k)}</NavLink>)}
        </nav>
        {/* The important controls stay on the first line next to the logo, on every screen */}
        <div className="sh-tools">
          <button className="ib lang-btn" onClick={() => setLang(ar ? "en" : "ar")} aria-label={t("aLang")}>{ar ? "En" : "ع"}</button>
          <button className={"theme-btn " + (dark ? "to-light" : "to-dark")} onClick={toggle} aria-label={label} title={label}>
            <span className={"swap" + (dark ? " active" : "")}>{SUN}{MOON}</span>
          </button>
          {user && <Link className="me" to="/profile" title={t("nProfile")} aria-label={t("nProfile")}><Avatar user={user} /></Link>}
          {user && <button className="ib out-ic" aria-label={t("logout")} title={t("logout")} onClick={() => { nav("/"); logout(); }}><Anim name="logout" size={22} interaction="hover-replay" strokeColor="currentColor" /></button>}
          {!user && <div className="sh-auth"><Link className="ib login" to="/login">{t("login")}</Link><Link className="btn" to="/register">{t("signup")}</Link></div>}
          {links.length > 0 && <button className="menu-btn" aria-label={t("aMenu")} aria-expanded={open} aria-controls="main-nav" onClick={() => setOpen(!open)}><Anim name="menu" size={24} interaction="click-toggle" active={open} /></button>}
        </div>
      </div>
    </header>
  );
}
