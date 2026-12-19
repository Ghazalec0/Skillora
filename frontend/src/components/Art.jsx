import { useState } from "react";
import CatIcon from "./CatIcon";

// A colored block with the skill's animated icon. If a photo exists in /public/images it is shown on top; if not, the icon stays.
export default function Art({ hue, cat, src, className = "", style }) {
  const [ok, setOk] = useState(true);
  return (
    <div className={"art " + className} style={{ background: `hsl(${hue} 45% 38%)`, ...style }}>
      <CatIcon cat={cat} size={className.includes("sm") ? 26 : 76} />{src && ok && <img src={src} alt="" loading="lazy" onError={() => setOk(false)} />}
    </div>
  );
}
