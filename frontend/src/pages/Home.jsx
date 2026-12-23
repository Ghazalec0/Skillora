import { posterOf } from "../utils";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api";
import { CATS, S } from "../mock/data";
import { useLang } from "../context/LangContext";
import SearchBox from "../components/SearchBox";
import DealsShowcase from "../components/DealsShowcase";
import Stepper from "../components/Stepper";
import CatIcon from "../components/CatIcon";
import Anim from "../components/Anim";
import heroImg from "../assets/hero.jpg";

// Payment timeline card: invoice, Paymob, escrow, delivered (plays once)
function LiveTracker() {
  const { t } = useLang(), [i, setI] = useState(0);
  useEffect(() => { const ids = [1, 2, 3].map((n) => setTimeout(() => setI(n), 900 * n)); return () => ids.forEach(clearTimeout); }, []);
  return <div className="cardx"><div className="top">{t("live")}</div><div className="bd"><Stepper steps={t("st")} i={i} /></div></div>;
}

export default function Home() {
  const { t, ar, fmt } = useLang(), nav = useNavigate(), [list, setList] = useState([]), [reels, setReels] = useState([]), [q, setQ] = useState("");
  useEffect(() => { api.services({}).then(setList); api.reels().then((r) => setReels(r.slice(0, 4))); }, []);
  // how many talents offer each skill (every talent counted once)
  const talentsIn = (cat) => new Set(list.filter((s) => s.cat === cat).map((s) => s.by)).size;
  return (
    <>
      {/* Full-width hero: the scene image with a centered glass card (the navbar floats transparently above it) */}
      <section className="home-hero" style={{ backgroundImage: `url(${heroImg})` }}>
        <div className="hh-card">
          <span className="hh-tag">{t("heroBadge")}</span>
          <h1>{t("heroT")}</h1>
          <p className="hh-desc">{t("heroDesc")}</p>
          <SearchBox value={q} onChange={setQ} onSubmit={(e) => { e.preventDefault(); nav(`/match?q=${encodeURIComponent(q)}`); }} placeholder={t("search")} btn={t("findTalents")} />
          <div className="hh-chips">{CATS.map((c) => <Link key={c[0]} className="hh-chip" to={`/explore?category=${c[0]}`} title={ar ? c[3] : c[2]} aria-label={ar ? c[3] : c[2]}><CatIcon cat={c[0]} size={22} loop={false} hover /></Link>)}</div>
        </div>
      </section>

      <div className="home-body">
        <div className="marquee" aria-hidden="true"><div className="track">{[...CATS, ...CATS, ...CATS].map((c, i) => <span className="mq" key={i} style={{ "--h": (i % CATS.length) * 40 }}><CatIcon cat={c[0]} size={22} loop={false} hover /> {ar ? c[3] : c[2]}</span>)}</div></div>

        <h2 className="sec">{t("cats")}</h2>
        <div className="tiles">{CATS.map((c, i) => (
          <Link key={c[0]} className="tile" style={{ "--h": i * 40 }} to={`/explore?category=${c[0]}`}>
            <CatIcon cat={c[0]} size={44} /><b>{ar ? c[3] : c[2]}</b><small className="tile-n">{t("talentsN").replace("{n}", fmt(talentsIn(c[0])))}</small>
          </Link>))}</div>

        <section className="tl-band">
          <div className="tl-head"><div><h2>{t("tlHomeT")}</h2><p>{t("tlHomeD")}</p></div></div>
          <DealsShowcase />
        </section>

        <h2 className="sec">{t("safe")}</h2>
        <div className="safe-grid">
          <div className="three steps">{[["s1", "card"], ["s2", "box"], ["s3", "done"]].map(([k, e], i) => <div key={k} style={{ "--c": ["var(--pri)", "var(--sec)", "var(--coral)"][i] }}><span className="big-e"><Anim name={e} size={44} interaction="hover" strokeColor="currentColor" /></span><h3>{t(k + "t")}</h3><p className="mute">{t(k + "d")}</p></div>)}</div>
          <LiveTracker />
        </div>

        <div className="row sp" style={{ marginTop: 44, alignItems: "flex-end" }}>
          <div><h2 className="sec" style={{ margin: 0 }}>{t("galT")}</h2><p className="mute" style={{ margin: "14px 0 0" }}>{t("rlT")}</p></div>
          <Link className="btn g" to="/explore?view=videos">{t("seeGallery")}</Link>
        </div>
        <div className="reels home-gal">{reels.map((r) => { const s = r.service || S.find((x) => x.id === r[0]); if (!s) return null; return (
          <Link className="reel" to="/explore?view=videos" key={r[0]} style={{ background: `hsl(${s.hue} 50% 32%)` }}>
            <video src={r[4]} poster={posterOf(r[4])} autoPlay loop muted playsInline preload="metadata" aria-hidden="true" onContextMenu={(e) => e.preventDefault()} />
            <div className="shade" /><b className="reel-title" dir="auto">{ar ? r[2] : r[1]}</b><span>{fmt(r[3])} {'\u2665'}</span>
          </Link>); })}</div>
              </div>
    </>
  );
}

