import { useEffect, useState } from "react";
import { loadingBus } from "../api/bus";
import { useLang } from "../context/LangContext";
import logo from "../assets/logo.png";

const DOTS = 14;
// A loading screen that only appears when something the person started takes longer than half a second,
// and never stays more than 12 seconds even if a request hangs.
export default function Loader() {
  const { ar } = useLang(), [show, setShow] = useState(false);
  useEffect(() => {
    let timer = null, hide = null, cap = null;
    const on = (n) => {
      if (n > 0) { clearTimeout(hide); if (!timer) timer = setTimeout(() => { setShow(true); clearTimeout(cap); cap = setTimeout(() => setShow(false), 12000); }, 500); }
      else { clearTimeout(timer); clearTimeout(cap); timer = null; hide = setTimeout(() => setShow(false), 180); }
    };
    const off = loadingBus.subscribe(on);
    return () => { off(); clearTimeout(timer); clearTimeout(hide); clearTimeout(cap); };
  }, []);
  if (!show) return null;
  return (
    <div className="boot" role="status" aria-live="polite">
      <div className="boot-brand" dir={ar ? "rtl" : "ltr"}>
        <div className="boot-mark">
          <div className="boot-dots" aria-hidden="true">{Array.from({ length: DOTS }, (_, i) => <i key={i} style={{ "--i": i, "--k": i / (DOTS - 1) }} />)}</div>
          <img src={logo} alt="" />
        </div>
        <span className={"boot-word" + (ar ? " logo-ar" : "")}>{ar ? "اسكيلورا" : "Skillora"}</span>
      </div>
    </div>
  );
}
