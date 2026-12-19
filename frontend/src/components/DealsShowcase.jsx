import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useLang } from "../context/LangContext";
import Anim from "./Anim";

// A short looping demo (about 8 seconds) of "Skillora Deals": a client's need, a talent submits a proposal, proposals appear, one is chosen.
const STEPS = 6, MS = 1350;
export default function DealsShowcase() {
  const { t, fmt, money } = useLang(), [s, setS] = useState(0), [paused, setPaused] = useState(false);
  const still = typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
  useEffect(() => { if (still || paused) return; const id = setInterval(() => setS((x) => (x + 1) % STEPS), MS); return () => clearInterval(id); }, [paused, still]);
  const step = still ? 5 : s;
  const rows = [["dsP1", 1200, "4.9"], ["dsP2", 1000, "4.7"], ["dsP3", 1400, "4.8"]];
  return (
    <section className="ds" data-s={step} aria-label={t("tlHomeT")}>
      <div className="ds-top"><b>{t("nTimeline")}</b><button type="button" className="ds-pp" onClick={() => setPaused(!paused)} aria-label={paused ? "Play" : "Pause"}><Anim name="playPause" size={20} interaction="click-toggle" active={paused} strokeColor="#fff" fillColor="#fff" /></button></div>
      <div className="ds-body">
        <div className="ds-post">
          <div className="row"><span className="av">{t("dsClientLetter")}</span><div><b>{t("dsClient")}</b><br /><span className="tag t-need">{t("lookingFor")}</span></div></div>
          <h4 dir="auto">{t("dsTitle")}</h4><p className="mute" dir="auto" style={{ margin: "4px 0 10px" }}>{t("dsDesc")}</p>
          <div className="row sp"><b className="price">{money(800)} - {money(1500)}</b>
            <span className="ds-btnw"><Link to="/timeline" className="btn v">{t("sendProp")}</Link><i className="ds-cur" aria-hidden="true" /></span></div>
        </div>
        <div className="ds-props">
          <b>{t("propT")}</b>
          {rows.map(([k, p, r], j) => <div key={k} className={"ds-row r" + (j + 1)}><span className="av">{t(k)[0]}</span><span>{t(k)}</span><span className="mute"><Anim name="star" size={14} interaction="click-toggle" active strokeColor="#f5a623" fillColor="#f5a623" /> {fmt(r)}</span><b>{money(p)}</b><i className="ds-ok"><Anim name="tick" size={14} interaction="click-replay" autoplay loop={false} strokeColor="#04100f" /></i></div>)}
          <div className="ds-done"><Anim name="lock" size={18} interaction="loop" strokeColor="#6ee7d0" /> {t("dsDone")}</div>
        </div>
      </div>
      <div className="ds-foot"><span>{t("heroBadge")}</span><Link to="/timeline" className="btn">{t("tlJoin")}</Link></div>
      <i className="ds-bar" key={paused ? "p" : "r"} />
    </section>
  );
}
