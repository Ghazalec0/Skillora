import { posterOf } from "../utils";
import { useEffect, useState } from "react";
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
        : <video src={media.url} poster={posterOf(media.url)} muted autoPlay loop playsInline preload="metadata" aria-hidden="true" onContextMenu={(e) => e.preventDefault()} />}
      {visuals.length > 1 && <MultiMediaBadge />}
    </div>
  );
}

// Attachments of a post. Photos and videos open in a viewer on the same page (click to enlarge, Esc or click outside to close).
export default function Media({ items = [] }) {
  const { t } = useLang(), [view, setView] = useState(null);
  useEffect(() => {
    if (!view) return;
    const k = (e) => e.key === "Escape" && setView(null);
    addEventListener("keydown", k); document.body.style.overflow = "hidden";
    return () => { removeEventListener("keydown", k); document.body.style.overflow = ""; };
  }, [view]);
  if (!items.length) return null;
  const imgs = items.filter((m) => m.kind === "image"), vids = items.filter((m) => m.kind === "video"), files = items.filter((m) => m.kind === "file");
  const hasMultipleVisuals = imgs.length + vids.length > 1;
  return (
    <div className="media">
      {hasMultipleVisuals && <MultiMediaBadge />}
      {imgs.length > 0 && <div className={"mg n" + Math.min(imgs.length, 4)}>{imgs.map((m, i) => <button type="button" key={i} className="m-btn" aria-label={t("viewMedia")} onClick={() => setView(m)}><img src={m.url} alt="" loading="lazy" /></button>)}</div>}
      {vids.map((m, i) => <button type="button" key={i} className="m-vid" aria-label={t("viewMedia")} onClick={() => setView(m)}><video src={m.url} poster={posterOf(m.url)} preload="metadata" muted onContextMenu={(e) => e.preventDefault()} /><span className="play"><Anim name="playPause" size={30} interaction="hover-replay" strokeColor="#fff" fillColor="#fff" /></span></button>)}
      {files.map((m, i) => <a key={i} className="chip" href={m.url} download={m.name}><Anim name="file" size={18} interaction="hover-replay" /> {m.name}</a>)}
      {view && createPortal(
        <div className="lb" role="dialog" aria-modal="true" onClick={() => setView(null)}>
          <button type="button" className="lb-x" aria-label={t("closeL")} onClick={() => setView(null)}><Anim name="close" size={26} interaction="hover-replay" strokeColor="#fff" /></button>
          <div className="lb-in" onClick={(e) => e.stopPropagation()}>{view.kind === "image" ? <img src={view.url} alt="" /> : <video src={view.url} poster={posterOf(view.url)} controls controlsList="nodownload" disablePictureInPicture autoPlay onContextMenu={(e) => e.preventDefault()} />}</div>
        </div>, document.body)}
    </div>
  );
}
