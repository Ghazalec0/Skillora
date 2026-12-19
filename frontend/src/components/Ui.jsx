import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useLang } from "../context/LangContext";
import Anim from "./Anim";

export function Badge({ kind = "", children }) { return <span className={"bdg " + kind}>{children}</span>; }
export const stKind = (s) => ({ closed: "", in_progress: "ok", open: "warn", approved: "ok", pending: "warn", rejected: "bad", completed: "ok", cancelled: "bad", refunded: "bad", disputed: "bad" }[s] || "");

// A row of filter chips. On tablets and phones it scrolls sideways with arrow buttons (no visible scrollbar).
export function Tabs({ items, value, onChange }) {
  const ref = useRef(), [can, setCan] = useState({ p: false, n: false }), { ar, t } = useLang();
  const upd = () => { const e = ref.current; if (!e) return; const x = Math.abs(e.scrollLeft); setCan({ p: x > 2, n: x + e.clientWidth < e.scrollWidth - 2 }); };
  useEffect(() => { upd(); addEventListener("resize", upd); return () => removeEventListener("resize", upd); }, [items.length]);
  const go = (d) => { const s = document.documentElement.dir === "rtl" ? -1 : 1; ref.current.scrollBy({ left: d * s * 200, behavior: "smooth" }); };
  return (
    <div className="tabs">
      <button type="button" className="ta" hidden={!can.p} aria-label={t("aPrev")} onClick={() => go(-1)}><Anim name={ar ? "next" : "prev"} size={18} interaction="hover-replay" /></button>
      <div className="tabs-sc" ref={ref} onScroll={upd}>{items.map(([k, l]) => <button key={k} type="button" className={"chip" + (value === k ? " on" : "")} onClick={() => onChange(k)}>{l}</button>)}</div>
      <button type="button" className="ta" hidden={!can.n} aria-label={t("aNext")} onClick={() => go(1)}><Anim name={ar ? "prev" : "next"} size={18} interaction="hover-replay" /></button>
    </div>
  );
}
export function Avatar({ user, size }) { return <span className="av" style={size ? { width: size, height: size, fontSize: size / 2.4 } : undefined}>{user.avatar ? <img src={user.avatar} alt="" /> : user.name[0]}</span>; }
// Talents can only publish after the admin approves their account
export function TalentGate({ children }) {
  const { user } = useAuth(), { t } = useLang();
  if (user.tstatus === "approved") return children;
  return <div className="notice"><b>{t("ast")[user.tstatus]}</b><p style={{ margin: "6px 0" }}>{t("gateMsg")}</p>{user.tstatus !== "pending" && <Link className="btn" to="/apply">{t("applyNow")}</Link>}</div>;
}
