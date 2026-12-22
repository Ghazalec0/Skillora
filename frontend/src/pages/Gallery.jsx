import { LS, posterOf } from "../utils";
import { useEffect, useRef, useState } from "react";
import { usePaged } from "../components/Pager";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { api } from "../api";
import { S } from "../mock/data";
import { useAuth } from "../context/AuthContext";
import { useLang } from "../context/LangContext";
import Anim from "../components/Anim";

const PLAYBACK_RATES = [0.5, 0.75, 1, 1.25, 1.5, 2];

// A title the talent wrote in English is translated when the page is in Arabic (and the other way round).
// It needs a signed-in user and ANTHROPIC_API_KEY on the server; otherwise the original title stays.
const trCache = new Map();
const hasArabic = (s) => /[\u0600-\u06FF]/.test(s || "");
function useShownTitle(title, ar, canTranslate) {
  const [shown, setShown] = useState(title);
  useEffect(() => {
    setShown(title);
    if (!title || !canTranslate || hasArabic(title) === ar) return;
    const key = (ar ? "ar:" : "en:") + title;
    if (trCache.has(key)) { setShown(trCache.get(key)); return; }
    let live = true;
    api.translate(title).then((r) => { if (r?.text) { trCache.set(key, r.text); if (live) setShown(r.text); } }).catch(() => {});
    return () => { live = false; };
  }, [title, ar, canTranslate]);
  return shown;
}

function GalleryReel({ r, s, ar, nm, fmt, t, liked, likeDisabled, onLike, canTranslate }) {
  const videoRef = useRef(null), stageRef = useRef(null);
  const [playing, setPlaying] = useState(false), [muted, setMuted] = useState(true), [progress, setProgress] = useState(0), [duration, setDuration] = useState(0), [fullscreen, setFullscreen] = useState(false), [speed, setSpeed] = useState(1), [speedMenuOpen, setSpeedMenuOpen] = useState(false);
  const title = useShownTitle(ar ? r[2] : r[1], ar, canTranslate);
  useEffect(() => {
    const updateFullscreen = () => setFullscreen(document.fullscreenElement === stageRef.current);
    document.addEventListener("fullscreenchange", updateFullscreen);
    return () => document.removeEventListener("fullscreenchange", updateFullscreen);
  }, []);
  // No play button: the video starts when the mouse comes over it and stops when the mouse leaves.
  // Touch screens have no hover, so a tap still starts and stops it.
  const hoverPlay = (event) => { if (event.pointerType === "mouse") videoRef.current?.play().catch(() => {}); };
  const hoverStop = (event) => { if (event.pointerType === "mouse" && !document.fullscreenElement) videoRef.current?.pause(); window.__reelAudio?.pause(); };
  const togglePlayback = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) video.play().catch(() => {}); else video.pause();
  };
  const toggleSound = () => {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !video.muted;
    video.muted = nextMuted;
    setMuted(nextMuted);
    if (!window.__reelAudio) window.__reelAudio = new Audio();
    const audio = window.__reelAudio, src = audioOf(video.getAttribute("src"));
    if (!nextMuted && src) { if (audio.src !== src) audio.src = src; audio.loop = true; audio.currentTime = video.currentTime % 60; audio.play().catch(() => {}); video.play().catch(() => {}); }
    else audio.pause();
  };
  const toggleFullscreen = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else if (stageRef.current?.requestFullscreen) stageRef.current.requestFullscreen().catch(() => videoRef.current?.webkitEnterFullscreen?.());
    else if (videoRef.current?.webkitEnterFullscreen) videoRef.current.webkitEnterFullscreen();
  };
  const seek = (event) => {
    const video = videoRef.current, value = Number(event.target.value);
    if (!video || !Number.isFinite(video.duration)) return;
    video.currentTime = value;
    setProgress(value);
  };
  const changeSpeed = (rate) => {
    if (videoRef.current) videoRef.current.playbackRate = rate;
    setSpeed(rate);
    setSpeedMenuOpen(false);
  };
  return (
    <article className="reel gallery-reel">
      <b className="reel-title" dir="auto">{title}</b>
      <div
        className={"reel-video-stage show-play-control" + (playing ? " is-playing" : "")}
        ref={stageRef}
        onPointerEnter={hoverPlay}
        onPointerLeave={hoverStop}
      >
        <video
          ref={videoRef}
          src={r[4]}
          muted={muted}
          autoPlay
          loop
          playsInline
          preload="auto"
          aria-label={title}
          onClick={togglePlayback}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onTimeUpdate={(event) => setProgress(event.currentTarget.currentTime)}
          onLoadedMetadata={(event) => { setDuration(event.currentTarget.duration); if (event.currentTarget.paused) event.currentTarget.currentTime = 0.1; }}
          onContextMenu={(event) => event.preventDefault()}
        />
        <div className="reel-social">
          <button type="button" className={"reel-stat like" + (liked ? " on" : "")} aria-label={`${t("like")}: ${fmt(r[3] + (liked ? 1 : 0))}`} aria-pressed={liked} disabled={likeDisabled} onClick={() => onLike(s.id)}>
                        {liked ? <span style={{ color: "#ff4d67", fontSize: 24, lineHeight: 1 }}>♥</span> : <Anim name="heart" size={22} strokeColor="#fff" fillColor="transparent" />}
            <span>{fmt(r[3] + (liked ? 1 : 0))}</span>
          </button>
          <div className="reel-stat reel-views" aria-label={`${t("views")}: ${fmt(s.views)}`}>
            <Anim name="eye" size={21} strokeColor="#fff" />
            <span>{fmt(s.views)}</span>
          </div>
        </div>
        <div className="reel-controls">
          <div className="reel-speed-control">
            <button type="button" className="reel-speed" aria-label={t("playbackSpeed")} aria-haspopup="menu" aria-expanded={speedMenuOpen} onClick={() => setSpeedMenuOpen((open) => !open)}>x{speed}</button>
            {speedMenuOpen && <div className="reel-speed-menu" role="menu" aria-label={t("playbackSpeed")}>
              {PLAYBACK_RATES.map((rate) => <button key={rate} type="button" role="menuitemradio" aria-checked={speed === rate} onClick={() => changeSpeed(rate)}>{rate}x</button>)}
            </div>}
          </div>
          <input type="range" min="0" max={duration || 1} step="0.1" value={duration ? Math.min(progress, duration) : 0} disabled={!duration} aria-label={t("videoProgress")} onChange={seek} />
          <button
            type="button"
            className="reel-fullscreen"
            aria-label={t(fullscreen ? "exitFullscreen" : "enterFullscreen")}
            onClick={toggleFullscreen}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              aria-hidden="true"
            >
              {fullscreen
                ? <path d="M8 3v5H3m13-5v5h5M3 16h5v5m13-5h-5v5" />
                : <path d="M3 8V3h5m8 0h5v5M3 16v5h5m8 0h5v-5" />}
            </svg>
          </button>
        </div>
      </div>
      <div className="reel-info">
        <span className="reel-owner">{nm(s)}</span>
        <div className="reel-actions">
          <Link className="btn" to={`/service/${s.id}`}>{t("ord")}</Link>
        </div>
      </div>
    </article>
  );
}

// The video view of Explore: the same services the cards show (already filtered and sorted by Explore), as short videos.
export function Reels({ services }) {
  const { t, ar, nm, fmt } = useLang(), { user, loading } = useAuth(), [list, setList] = useState(null), [liked, setLiked] = useState(() => Object.fromEntries(LS.get("favServices", []).map((id) => [id, true])));
  const nav = useNavigate(), loc = useLocation();
  useEffect(() => { api.reels().then(setList); }, []);
  // The green heart is the favourite: it is saved on this device and the sort dropdown filters by it
  const toggleLike = (id) => {
    if (loading) return;
    if (!user) { nav("/login", { state: { from: loc.pathname + loc.search, need: true } }); return; }
    setLiked((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      LS.set("favServices", Object.keys(next).filter((k) => next[k]));
      return next;
    });
  };
  // Same order as the cards; a service without a video simply has no reel
  // A reel belongs to a service (the server sends it as r.service); the demo data uses the service id as the reel id
  const byService = new Map();
  (list || []).forEach((r) => { const k = String(r.service?.id ?? r[0]); byService.set(k, [...(byService.get(k) || []), r]); });
  const rows = services ? services.flatMap((x) => byService.get(String(x.id)) || []) : (list || []);
  // The arena is divided like the cards: 8 videos per page
  const [per, setPer] = useState(() => window.innerWidth <= 640 ? 4 : window.innerWidth <= 1024 ? 6 : 8);
  useEffect(() => { const onR = () => setPer(window.innerWidth <= 640 ? 4 : window.innerWidth <= 1024 ? 6 : 8); window.addEventListener("resize", onR); return () => window.removeEventListener("resize", onR); }, []);
  const { items: pageRows, pager } = usePaged(rows, per, services ? services.map((x) => x.id).join(",") : "");
  if (!list) return null;
  if (!rows.length) return <p className="mute">{t("noVideos")}</p>;
  return (<>
    <div className="reels">
      {pageRows.map((r) => {
        const s = r.service || S.find((x) => x.id === r[0]);
        if (!s) return null;
        return <GalleryReel key={r[0]} r={r} s={s} ar={ar} nm={nm} fmt={fmt} t={t} liked={!!liked[s.id]} likeDisabled={loading} onLike={toggleLike} canTranslate={!!user} />;
      })}
    </div>
    {pager}
  </>);
}






