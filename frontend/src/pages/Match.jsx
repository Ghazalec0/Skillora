import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { CATS } from "../mock/data";
import { useLang } from "../context/LangContext";
import Ring from "../components/Ring";
import Anim from "../components/Anim";

// Smart match: the client writes what they need in their own words, we show what we understood and recommend talents.
export default function Match() {
  const { t, ar, fmt, money, pick } = useLang(), [sp, setSp] = useSearchParams(), q = sp.get("q") || "", [r, setR] = useState(null), [text, setText] = useState(q);
  useEffect(() => { setText(q); setR(null); if (q.trim()) api.matchTalents(q).then(setR); }, [q]);
  const catName = (k) => { const c = CATS.find((x) => x[0] === k); return c ? (ar ? c[3] : c[2]) : k; };
  const why = ([k, v], cat) => t(k).replace("{cat}", catName(cat)).replace("{n}", fmt(v));
  return (
    <div style={{ maxWidth: 860 }}>
      <h1>{t("matchT")}</h1><p className="mute">{t("matchSub")}</p>
      <form className="bx" onSubmit={(e) => { e.preventDefault(); if (text.trim()) setSp({ q: text.trim() }); }}>
        <div className="fld"><label>{t("editQuery")}</label><textarea value={text} onChange={(e) => setText(e.target.value)} /></div>
        <button className="btn" style={{ marginTop: 10 }}>{t("findTalents")}</button>
      </form>
      {q && !r && <p className="mute">{t("loading")}</p>}
      {r && r.unclear && <div className="notice">{t("unclear")} <Link className="lnk" to={`/explore?q=${encodeURIComponent(q)}`}>{t("browseAll")}</Link></div>}
      {r && !r.unclear && <>
        <div className="bx v"><h3>{t("understood")}</h3>
          <div className="chips" style={{ margin: "8px 0" }}>{r.cats.map((c) => <span className="chip on" key={c.cat}>{catName(c.cat)}</span>)}
            {r.urgent && <span className="chip">{t("urgentFlag")}</span>}{r.budget && <span className="chip">{t("budgetFlag")}: {money(r.budget)}</span>}</div>
          <p className="mute" style={{ margin: 0 }}>{r.confidence !== "low" && <>{t("aiConf")}: <b>{t("confLvl")[r.confidence]}</b> · </>}{t("matchNote")}</p>
          <p style={{ margin: "12px 0 0" }}><Link className="btn v" to="/timeline" state={{ draft: { cat: r.cats[0].cat, desc: q } }}>{t("postAsJob")}</Link></p></div>
        <h2 style={{ margin: "22px 0 10px" }}>{t("recT")}</h2>
        {r.providers.map((p) => (
          <article className="bx" key={p.name}>
            <div className="row sp"><div className="row"><span className="av" style={{ width: 44, height: 44, fontSize: "1.1rem" }}>{p.av ? <img src={p.av} alt="" /> : (ar ? p.na : p.name)[0]}</span>
              <div><b>{ar ? p.na : p.name}</b><p className="mute" style={{ margin: 0 }}><Anim name="star" size={14} interaction="click-toggle" active strokeColor="#f5a623" fillColor="#f5a623" /> {fmt(p.rt)} · {fmt(p.jobs)} {t("jobs")}</p></div></div>
              <div className="row"><Ring n={p.trust} fmt={fmt} /><span className="mute">{t("ts")}</span></div></div>
            <p className="mute" style={{ margin: "10px 0 6px" }}>{t("whyT")}</p>
            <div className="chips">{p.reasons.map((x) => <span className="bdg ok" key={x[0]}>{why(x, p.cat)}</span>)}</div>
            <div className="row sp" style={{ marginTop: 12 }}><span className="mute">{t("fr")} <b className="price">{money(p.from)}</b></span><Link className="btn g" to={`/service/${p.services[0].id}`}>{t("viewService")}</Link></div>
          </article>))}
        {!r.providers.length && <p className="mute">{t("noJobs")}</p>}
      </>}
    </div>
  );
}
