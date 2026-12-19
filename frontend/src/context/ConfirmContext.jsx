import { createContext, useContext, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLang } from "./LangContext";

// A confirmation dialog drawn inside the page (the browser's own window.confirm looks foreign, drops from the top and is blocked in embedded previews).
//   const confirm = useConfirm();
//   if (!(await confirm(t("confirmDel"), { tone: "danger" }))) return;
// Options: tone ("danger" | "info"), title, ok (button text), cancel (button text). A plain string still works.
const Ctx = createContext(async () => true);
export const useConfirm = () => useContext(Ctx);

const Icon = ({ tone }) => tone === "danger"
  ? <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 6h18" /><path d="M8 6V4.5A1.5 1.5 0 0 1 9.5 3h5A1.5 1.5 0 0 1 16 4.5V6" /><path d="M6 6l1 13.5A1.5 1.5 0 0 0 8.5 21h7a1.5 1.5 0 0 0 1.5-1.5L18 6" /><path d="M10 11v6M14 11v6" /></svg>
  : <svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M9.5 9.5a2.5 2.5 0 1 1 3.6 2.2c-.7.4-1.1.9-1.1 1.8" /><path d="M12 17h.01" /></svg>;

export function ConfirmProvider({ children }) {
  const { t } = useLang(), [dlg, setDlg] = useState(null), [closing, setClosing] = useState(false), res = useRef(), okRef = useRef(), last = useRef();
  const confirm = (message, opts = {}) => new Promise((r) => {
    last.current = document.activeElement; res.current = r; setClosing(false);
    setDlg({ message, tone: opts.tone || "info", title: opts.title, ok: opts.ok, cancel: opts.cancel });
  });
  const done = (v) => {
    if (!dlg || closing) return;
    setClosing(true); // let the closing animation play, then answer
    setTimeout(() => { setDlg(null); setClosing(false); res.current?.(v); last.current?.focus?.(); }, 160);
  };
  useEffect(() => {
    if (!dlg) return;
    const key = (e) => {
      if (e.key === "Escape") { e.preventDefault(); done(false); }
      if (e.key === "Tab") { // keep the focus inside the dialog
        const b = [...document.querySelectorAll(".cfm-box button")]; if (!b.length) return;
        const i = b.indexOf(document.activeElement), n = e.shiftKey ? (i <= 0 ? b.length - 1 : i - 1) : (i === b.length - 1 ? 0 : i + 1);
        e.preventDefault(); b[n].focus();
      }
    };
    addEventListener("keydown", key); document.body.style.overflow = "hidden"; okRef.current?.focus();
    return () => { removeEventListener("keydown", key); document.body.style.overflow = ""; };
  }, [dlg, closing]);
  const danger = dlg?.tone === "danger";
  const title = dlg?.title || t(danger ? "cfDelTitle" : "cfTitle");
  return (
    <Ctx.Provider value={confirm}>
      {children}
      {dlg && createPortal(
        <div className={"cfm" + (closing ? " out" : "")} onMouseDown={(e) => e.target === e.currentTarget && done(false)}>
          <div className={"cfm-box " + dlg.tone} role="alertdialog" aria-modal="true" aria-labelledby="cfm-t" aria-describedby="cfm-d">
            <span className="cfm-ic"><Icon tone={dlg.tone} /></span>
            <h3 id="cfm-t">{title}</h3>
            <p id="cfm-d">{dlg.message}</p>
            <div className="cfm-act">
              <button type="button" className="cfm-b ghost" onClick={() => done(false)}>{dlg.cancel || t("cancelBtn")}</button>
              <button type="button" ref={okRef} className={"cfm-b " + (danger ? "danger" : "ok")} onClick={() => done(true)}>{dlg.ok || t(danger ? "cfDelOk" : "yes")}</button>
            </div>
          </div>
        </div>, document.body)}
    </Ctx.Provider>
  );
}
