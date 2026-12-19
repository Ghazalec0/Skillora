import { useLang } from "../context/LangContext";
import Anim from "./Anim";

// Star rating: animated stars (filled = rating), the average and (optionally) how many reviews
const GOLD = "#f5a623";
export default function Stars({ v, n }) {
  const { fmt } = useLang(), r = Math.round(v);
  return <span className="stars" aria-label={`${v} / 5`}><span aria-hidden="true" className="st-row">{[1, 2, 3, 4, 5].map((i) => <Anim key={i} name="star" size={15} interaction="click-toggle" active={i <= r} strokeColor={i <= r ? GOLD : "var(--line)"} fillColor={GOLD} />)}</span> <b>{fmt(v)}</b>{n !== undefined && <span className="mute"> ({fmt(n)})</span>}</span>;
}
