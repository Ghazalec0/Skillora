import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useLang } from "../context/LangContext";

// Crop a profile photo before saving: drag to move, slider (or pinch/wheel) to zoom.
// What is inside the circle is exactly what the round avatar will show.
const BOX = 300;
export default function AvatarCrop({ src, onDone, onCancel }) {
  const { t } = useLang(), img = useRef(), drag = useRef(null);
  const [nat, setNat] = useState(null), [zoom, setZoom] = useState(1), [pos, setPos] = useState({ x: 0, y: 0 });
  const base = nat ? Math.max(BOX / nat.w, BOX / nat.h) : 1, scale = base * zoom;
  const clamp = (p, z = zoom) => {
    if (!nat) return p;
    const s = base * z, mx = Math.max(0, (nat.w * s - BOX) / 2), my = Math.max(0, (nat.h * s - BOX) / 2);
    return { x: Math.min(mx, Math.max(-mx, p.x)), y: Math.min(my, Math.max(-my, p.y)) };
  };
  useEffect(() => { setPos((p) => clamp(p)); }, [zoom, nat]);
  const down = (e) => { drag.current = { x: e.clientX - pos.x, y: e.clientY - pos.y }; e.currentTarget.setPointerCapture(e.pointerId); };
  const move = (e) => { if (drag.current) setPos(clamp({ x: e.clientX - drag.current.x, y: e.clientY - drag.current.y })); };
  const up = () => { drag.current = null; };
  const save = () => {
    const c = document.createElement("canvas"); c.width = c.height = 512;
    const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, 512, 512);
    const k = 512 / BOX, w = nat.w * scale * k, h = nat.h * scale * k;
    g.drawImage(img.current, (512 - w) / 2 + pos.x * k, (512 - h) / 2 + pos.y * k, w, h);
    onDone(c.toDataURL("image/jpeg", 0.88));
  };
  return createPortal(
    <div className="crop-ov" role="dialog" aria-label={t("cropTitle")}>
      <div className="crop-card">
        <h3 style={{ margin: "0 0 4px" }}>{t("cropTitle")}</h3>
        <p className="mute" style={{ margin: "0 0 12px" }}>{t("cropHint")}</p>
        <div className="crop-box" onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
          onWheel={(e) => setZoom((z) => Math.min(3, Math.max(1, z - Math.sign(e.deltaY) * 0.1)))}>
          <img ref={img} src={src} alt="" draggable={false}
            onLoad={(e) => setNat({ w: e.target.naturalWidth, h: e.target.naturalHeight })}
            style={nat ? { width: nat.w * scale, height: nat.h * scale, transform: "translate(calc(-50% + " + pos.x + "px), calc(-50% + " + pos.y + "px))" } : { opacity: 0 }} />
          <span className="crop-ring" />
        </div>
        <div className="row" style={{ gap: 10, marginTop: 14 }}>
          <span className="mute">{t("zoomL")}</span>
          <input type="range" min="1" max="3" step="0.01" value={zoom} onChange={(e) => setZoom(+e.target.value)} style={{ flex: 1 }} aria-label={t("zoomL")} />
        </div>
        <div className="row" style={{ gap: 10, marginTop: 14 }}>
          <button type="button" className="btn" disabled={!nat} onClick={save}>{t("usePhoto")}</button>
          <button type="button" className="btn g" onClick={onCancel}>{t("cancelL")}</button>
        </div>
      </div>
    </div>, document.body);
}
