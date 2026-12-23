import { posterOf } from "../utils";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLang } from "../context/LangContext";
import Anim from "./Anim";

function MultiMediaBadge() {
  return <span className="multi-media-badge" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="7" y="3" width="13" height="13" rx="3" /><rect x="4" y="8" width="13" height="13" rx="3" /></svg></span>;
}

export function MediaPreview({ items = [] }) {
  const visuals = items.filter((m) => m.kind === "image" || m.kind === "video");
  const media = visuals[0];
  if (!media) return null;
  return (
    <div className="media-preview">
      {media.kind === "image"
        ? <img src={media.url} alt="" loading="lazy" />
        : <video src={media.url.split("#poster=")[0]} poster={posterOf(media.url)} muted autoPlay loop playsInline preload="metadata" aria-hidden="true" onContextMenu={(e) => e.preventDefault()} />}
      {visuals.length > 1 && <MultiMediaBadge />}
    </div>
  );
}

// Attachments of a post. Photos and videos open in a viewer on the same page.
// With more than one visual it becomes a gallery: arrows, keyboard, and swipe move between them.
export default function Media({ items = [] }) {
  const { t } = useLang(), [view, setView] = useState(-1), touchX = useRef(null);
  const visuals = items.filter((m) => m.kind === "image" || m.kind === "video");
  const step = (d) => setView((v) => (v + d + visuals.length) % visuals.length);
  useEffect(() => {
    if (view < 0) return;
    const k = (e) => {
      if (e.key === "Escape") setView(-1);
      if (e.key === "ArrowRight") step(1);
      if (e.key === "ArrowLeft") step(-1);
    };
    addEventListener("keydown", k); document.body.style.overflow = "hidden";
    return () => { removeEventListener("keydown", k); document.body.style.overflow = ""; };
  }, [view, visuals.length]);
  if (!items.length) return null;
  const imgs = items.filter((m) => m.kind === "image" && !items.some((v) => v.kind === "video" && posterOf(v.url) === m.url)), vids = items.filter((m) => m.kind === "video"), files = items.filter((m) => m.kind === "file");
  const cur = view >= 0 ? visuals[view] : null;
  const swipe = (e) => {
    if (touchX.current === null) return;
    const d = e.changedTouches[0].clientX - touchX.current;
    if (Math.abs(d) > 40) step(d < 0 ? 1 : -1);
    touchX.current = null;
  };
  return (
    <div className="media">
      {visuals.length > 1 && <MultiMediaBadge />}
      {imgs.length > 0 && <div className={"mg n" + Math.min(imgs.length, 4)}>{imgs.map((m, i) => <button type="button" key={i} className="m-btn" aria-label={t("viewMedia")} onClick={() => setView(visuals.indexOf(m))}><img src={m.url} alt="" loading="lazy" /></button>)}</div>}
      {vids.map((m, i) => <button type="button" key={i} className="m-vid" aria-label={t("viewMedia")} onClick={() => setView(visuals.indexOf(m))}><video autoPlay muted loop playsInline preload="auto" src={m.url.split("#poster=")[0]} poster={posterOf(m.url)} onContextMenu={(e) => e.preventDefault()} /><span className="play"><Anim name="playPause" size={30} interaction="hover-replay" strokeColor="#fff" fillColor="#fff" /></span></button>)}
      {files.map((m, i) => <a key={i} className="chip" href={m.url} download={m.name}><Anim name="file" size={18} interaction="hover-replay" /> {m.name}</a>)}
      {cur && createPortal(
        <div className="lb" role="dialog" aria-modal="true" onClick={() => setView(-1)}
          onTouchStart={(e) => (touchX.current = e.touches[0].clientX)} onTouchEnd={swipe}>
          <button type="button" className="lb-x" aria-label={t("closeL")} onClick={() => setView(-1)}><Anim name="close" size={26} interaction="hover-replay" strokeColor="#fff" /></button>
          {visuals.length > 1 && <>
            <button type="button" className="lb-nav prev" aria-label="Previous" onClick={(e) => { e.stopPropagation(); step(-1); }}>{'\u2039'}</button>
            <button type="button" className="lb-nav next" aria-label="Next" onClick={(e) => { e.stopPropagation(); step(1); }}>{'\u203a'}</button>
            <div className="lb-count" dir="ltr">{view + 1} / {visuals.length}</div>
          </>}
          <div className="lb-in" onClick={(e) => e.stopPropagation()}>{cur.kind === "image" ? <img src={cur.url} alt="" /> : <video key={cur.url} src={cur.url.split("#poster=")[0]} poster={posterOf(cur.url)} controls controlsList="nodownload" disablePictureInPicture autoPlay onContextMenu={(e) => e.preventDefault()} />}</div>
        </div>, document.body)}
    </div>
  );
}

