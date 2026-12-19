import { useEffect, useRef, useState } from "react";
import lottie from "lottie-web/build/player/lottie_light";
import { LORD_DIR } from "../config/catIcons";
import Anim from "./Anim";

// A Lordicon animation (Lottie JSON) from public/lordicon/<name>.json.
// If the file is not there (yet), the UseAnimations icon with the same key (config/anims.js) is shown instead.
const cache = new Map(); // name -> Promise<json | null>, so every icon file is downloaded once
const load = (name) => {
  if (!cache.has(name)) cache.set(name, fetch(import.meta.env.BASE_URL + LORD_DIR + "/" + name + ".json").then((r) => (r.ok ? r.json() : null)).catch(() => null));
  return cache.get(name);
};

export default function LordIcon({ name, size = 56, loop = true, hover = false }) {
  const box = useRef(), anim = useRef(), [data, setData] = useState(undefined); // undefined = loading, null = no file
  useEffect(() => { let dead = false; load(name).then((d) => !dead && setData(d)); return () => { dead = true; }; }, [name]);
  useEffect(() => {
    if (!data || !box.current) return;
    anim.current = lottie.loadAnimation({ container: box.current, renderer: "svg", loop: loop && !hover, autoplay: !hover, animationData: data });
    return () => anim.current?.destroy();
  }, [data, loop, hover]);
  // hover = play once when the pointer is over the icon (used in dense lists)
  const play = () => hover && anim.current?.goToAndPlay(0, true);
  return (
    <span className="lottie" style={{ width: size, height: size }} aria-hidden="true" onMouseEnter={play}>
      {data ? <span ref={box} style={{ display: "block", width: "100%", height: "100%" }} /> : data === null ? <Anim name={name} size={size} interaction={hover || !loop ? "hover-replay" : "loop"} /> : null}
    </span>
  );
}
