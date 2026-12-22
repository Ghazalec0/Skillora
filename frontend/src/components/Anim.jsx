import UseAnimations from "react-useanimations";
import { ANIMS } from "../config/anims";

// One animated UI icon from UseAnimations. name = a key of ANIMS (config/anims.js).
// Extra props go to UseAnimations: interaction ("hover" | "click-toggle" | "loop" ...), active, strokeColor, fillColor, speed, autoplay, loop.
export default function Anim({ name, size = 22, ...rest }) {
  const a = ANIMS[name] || (String(name).startsWith("cat-") ? ANIMS["cat-other"] : null);
  if (!a) return null;
  return <UseAnimations animation={a} size={size} aria-hidden="true" {...rest} />;
}
