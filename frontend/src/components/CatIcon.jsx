import LordIcon from "./LordIcon";

// The icon of a skill category (design, dev, wood ...). Lordicon file first, UseAnimations icon as the fallback.
export default function CatIcon({ cat, size = 44, loop = true, hover = false }) {
  return <LordIcon name={"cat-" + cat} size={size} loop={loop} hover={hover} />;
}
