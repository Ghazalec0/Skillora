import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { api } from "../api";
import { CATS } from "../mock/data";
import { LS } from "../utils";
import { useLang } from "../context/LangContext";
import ServiceCard from "../components/ServiceCard";
import SearchBox from "../components/SearchBox";
import Select from "../components/Select";
import CatIcon from "../components/CatIcon";
import { usePaged } from "../components/Pager";
import { Reels } from "./Gallery";

// Filters live in the URL (?q=...&category=...), so a search can be shared and the Back button works.
export default function Explore() {
  const { t, ar, fmt } = useLang(), [p, setP] = useSearchParams(), [list, setList] = useState(null);
  const q = p.get("q") || "", category = p.get("category") || "", maxPrice = p.get("maxPrice") || 10000, minTrust = p.get("minTrust") || 0;
  const [text, setText] = useState(q);
  // One page, two views of the same services: cards or short videos. Search, filters and sorting apply to both.
  const view = p.get("view") === "videos" ? "videos" : "grid", sort = p.get("sort") || "";
  useEffect(() => { api.services({ q, category, maxPrice, minTrust }).then(setList); }, [q, category, maxPrice, minTrust]);
  const set = (k, v) => { const n = new URLSearchParams(p); v ? n.set(k, v) : n.delete(k); setP(n, { replace: true }); };
  const SORTS = { views: (a, b) => b.views - a.views, trust: (a, b) => b.trust - a.trust, cheap: (a, b) => a.price - b.price };
  // Favourites are the services whose reel heart was tapped, kept on this device
  const favIds = LS.get("favServices", []).map(String);
  const sorted = !list ? list
    : sort === "fav" ? list.filter((s) => favIds.includes(String(s.id)))
    : SORTS[sort] ? [...list].sort(SORTS[sort]) : list;
  const [per, setPer] = useState(() => window.innerWidth <= 640 ? 4 : window.innerWidth <= 1024 ? 6 : 8);
  useEffect(() => { const onR = () => setPer(window.innerWidth <= 640 ? 4 : window.innerWidth <= 1024 ? 6 : 8); window.addEventListener("resize", onR); return () => window.removeEventListener("resize", onR); }, []);
  const cardList = (sorted || []).filter((s) => !(s.media || []).some((m) => m.kind === "video"));
  const { items, pager } = usePaged(cardList, per, q + category + maxPrice + minTrust + sort);
  return (
    <>
      <div className="flt">
        <SearchBox className="sbar" value={text} onChange={(v) => { setText(v); set("q", v); }} onSubmit={(e) => { e.preventDefault(); set("q", text); }} placeholder={t("search")} btn={t("go")} />
        <Select value={category} onChange={(v) => set("category", v)} options={[["", t("skillType")], ...CATS.map((c) => [c[0], ar ? c[3] : c[2], <CatIcon cat={c[0]} size={22} />])]} label={t("skillType")} />
        <label className="mute">{t("maxp")}: {fmt(maxPrice)}<input type="range" min="300" max="10000" step="100" style={{ "--v": (maxPrice - 300) / 97 + "%" }} value={maxPrice} onChange={(e) => set("maxPrice", e.target.value)} /></label>
        <label className="mute">{t("trust")}: {fmt(minTrust)}<input type="range" min="0" max="95" step="5" style={{ "--v": minTrust / 0.95 + "%" }} value={minTrust} onChange={(e) => set("minTrust", e.target.value)} /></label>
      </div>
      <div className="view-bar">
        <div className="view-sw" role="group" aria-label={t("viewAs")}>
          <button type="button" className={view === "grid" ? "on" : ""} aria-pressed={view === "grid"} onClick={() => set("view", "")}>{t("viewGrid")}</button>
          <button type="button" className={view === "videos" ? "on" : ""} aria-pressed={view === "videos"} onClick={() => set("view", "videos")}><svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true" style={{ marginInlineEnd: 6, verticalAlign: "-2px" }}><path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z" /></svg>{t("viewVideos")}</button>
        </div>
        <Select value={sort} onChange={(v) => set("sort", v)} label={t("sortBy")} options={[["", t("sortDefault")], ["fav", ar ? "Ø§Ù„Ù…ÙØ¶Ù„Ø©" : "Favourites"], ["views", t("sortViews")], ["trust", t("sortTrust")], ["cheap", t("sortCheap")]]} />
      </div>
      {list && (sorted.length ? (view === "videos" ? <Reels services={sorted} /> : <div className="grid">{items.map((s) => <ServiceCard key={s.id} s={s} />)}</div>) : <p className="mute">{sort === "fav" ? (ar ? "Ù„Ø³Ù‡ Ù…Ø¹Ù…Ù„ØªØ´ Ù…ÙØ¶Ù„Ø©ØŒ Ø¯ÙˆØ³ Ø¹Ù„Ù‰ Ø§Ù„Ù‚Ù„Ø¨ ÙÙŠ Ø£ÙŠ ÙÙŠØ¯ÙŠÙˆ ÙˆÙ‡ÙŠØ¸Ù‡Ø± Ù‡Ù†Ø§." : "No favourites yet. Tap the heart on any video and it will show here.") : t("none")}</p>)}
      {view === "grid" && pager}
    </>
  );
}
