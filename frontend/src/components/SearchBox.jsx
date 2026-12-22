import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import { CATS } from "../mock/data";
import { useLang } from "../context/LangContext";
import Art from "./Art";
import Anim from "./Anim";
import CatIcon from "./CatIcon";

// A search field with suggestions: matching categories (icon) and services (photo, or icon when there is no photo).
// The list is drawn in <body> (fixed position), like the Select dropdown, so cards can never cover it.
export default function SearchBox({ value, onChange, onSubmit, placeholder, btn, className = "hh-search" }) {
  const nav = useNavigate(), { ar, pick, money } = useLang(), [sug, setSug] = useState([]), [open, setOpen] = useState(false), [pos, setPos] = useState(null), box = useRef(), menu = useRef();
  const place = () => {
    const r = box.current?.getBoundingClientRect(); if (!r) return;
    setPos({ left: r.left, width: r.width, top: r.bottom + 8 });
  };
  useLayoutEffect(() => { if (open) place(); }, [open, sug]);
  useEffect(() => {
    const q = value.trim(); if (q.length < 2) { setSug([]); return; }
    const id = setTimeout(() => api.services({ q }).then((r) => setSug(r.slice(0, 5))), 200); return () => clearTimeout(id);
  }, [value]);
  useEffect(() => {
    if (!open) return;
    const out = (e) => { if (!box.current?.contains(e.target) && !menu.current?.contains(e.target)) setOpen(false); };
    addEventListener("mousedown", out); addEventListener("touchstart", out); addEventListener("resize", place); addEventListener("scroll", place, true);
    return () => { removeEventListener("mousedown", out); removeEventListener("touchstart", out); removeEventListener("resize", place); removeEventListener("scroll", place, true); };
  }, [open]);
  const q = value.trim().toLowerCase(), cats = q.length >= 2 ? CATS.filter((c) => (c[2] + c[3]).toLowerCase().includes(q)).slice(0, 2) : [];
  const go = (to) => { setOpen(false); nav(to); };
  return (
    <div className="sbx" ref={box}>
      <form className={className + " has-sic"} onSubmit={(e) => { setOpen(false); onSubmit(e); }}>
        <div className="search-field">
          <button type="button" className="sic" aria-label={value ? "Clear" : "Search"} onClick={() => { if (value) { onChange(""); setOpen(false); } box.current?.querySelector("input")?.focus(); }}><Anim name="search" size={24} interaction="click-toggle" active={!!value} strokeColor="currentColor" /></button>
          <input value={value} onChange={(e) => { onChange(e.target.value); setOpen(true); }} placeholder={placeholder} autoComplete="off" required />
        </div>
        <button className="btn">{btn}</button>
      </form>
      {open && pos && (cats.length > 0 || sug.length > 0) && createPortal(
        <ul ref={menu} className="sug" style={{ left: pos.left, width: pos.width, top: pos.top }}>
          {cats.map((c) => <li key={c[0]}><button type="button" onClick={() => go(`/explore?category=${c[0]}`)}><span className="sug-ic"><CatIcon cat={c[0]} size={22} loop={false} hover /></span><span>{ar ? c[3] : c[2]}</span></button></li>)}
          {sug.map((s) => <li key={s.id}><button type="button" onClick={() => go(`/service/${s.id}`)}><Art hue={s.hue} cat={s.cat} src={`/images/service-${s.id}.jpg`} className="sm" /><span dir="auto">{pick(s)}</span><b>{money(s.price)}</b></button></li>)}
        </ul>, document.body)}
    </div>
  );
}