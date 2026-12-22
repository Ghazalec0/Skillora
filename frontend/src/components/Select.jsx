import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

// A modern dropdown: rounded, with hover and an open animation. The list is drawn in <body> (fixed position) and opens below.
// options: [[value, label, icon?], ...] — icon is any node, shown in a small square before the label.
export default function Select({ value, onChange, options, placeholder = "", label }) {
  const [open, setOpen] = useState(false), [pos, setPos] = useState(null), box = useRef(), menu = useRef();
  const place = () => {
    const r = box.current?.getBoundingClientRect(); if (!r) return;
    const max = Math.max(80, Math.min(280, innerHeight - r.bottom - 16));
    setPos({ left: r.left, width: r.width, top: r.bottom + 6, max });
  };
  useLayoutEffect(() => { if (open) place(); }, [open]);
  useEffect(() => {
    if (!open) return;
    const out = (e) => { if (!box.current?.contains(e.target) && !menu.current?.contains(e.target)) setOpen(false); }, key = (e) => e.key === "Escape" && setOpen(false);
    addEventListener("mousedown", out); addEventListener("touchstart", out); addEventListener("keydown", key); addEventListener("resize", place); addEventListener("scroll", place, true);
    return () => { removeEventListener("mousedown", out); removeEventListener("touchstart", out); removeEventListener("keydown", key); removeEventListener("resize", place); removeEventListener("scroll", place, true); };
  }, [open]);
  const cur = options.find((o) => String(o[0]) === String(value));
  return (
    <div className={"sel" + (open ? " open" : "")} ref={box}>
      <button type="button" className="sel-btn" aria-haspopup="listbox" aria-expanded={open} aria-label={label} onClick={() => setOpen(!open)}>
        <span className={"sel-cur" + (cur ? "" : " mute")}>{cur?.[2] && <span className="sel-ic">{cur[2]}</span>}{cur ? cur[1] : placeholder}</span><i className="chev" />
      </button>
      {open && pos && createPortal(
        <ul ref={menu} className="sel-menu" role="listbox" style={{ left: pos.left, width: pos.width, top: pos.top, maxHeight: pos.max }}>
          {options.map(([v, l, ic]) => <li key={v} role="option" aria-selected={String(v) === String(value)} className={String(v) === String(value) ? "on" : ""} onClick={() => { onChange(v); setOpen(false); }}>{ic && <span className="sel-ic">{ic}</span>}<span>{l}</span></li>)}
        </ul>, document.body)}
    </div>
  );
}