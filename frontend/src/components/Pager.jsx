import { useEffect, useState } from "react";
import { useLang } from "../context/LangContext";
import Anim from "./Anim";

export const PER = 8; // items per page
// usePaged(list) gives the items of the current page and the page buttons. The page goes back to 1 when resetKey changes (filters).
export function usePaged(list, per = PER, resetKey = "") {
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [resetKey]);
  const pages = Math.max(1, Math.ceil(list.length / per)), p = Math.min(page, pages);
  return { items: list.slice((p - 1) * per, p * per), pager: pages > 1 ? <Pager page={p} pages={pages} onChange={(n) => { setPage(n); window.scrollTo({ top: 0, behavior: "smooth" }); }} /> : null };
}
function Pager({ page, pages, onChange }) {
  const { fmt, ar, t } = useLang(), nums = [], prev = ar ? "next" : "prev", next = ar ? "prev" : "next"; // RTL: the "previous" arrow points right
  for (let n = 1; n <= pages; n++) if (n === 1 || n === pages || Math.abs(n - page) <= 1) { if (nums.length && n - nums[nums.length - 1] > 1) nums.push("…" + n); nums.push(n); }
  return (
    <nav className="pager" aria-label={t("aPages")}>
      <button type="button" disabled={page === 1} onClick={() => onChange(page - 1)} aria-label={t("aPrevPage")}><Anim name={prev} size={18} interaction="hover-replay" /></button>
      {nums.map((n) => (typeof n === "string" ? <span key={n} className="gap">…</span> : <button key={n} type="button" className={n === page ? "on" : ""} aria-current={n === page ? "page" : undefined} onClick={() => onChange(n)}>{fmt(n)}</button>))}
      <button type="button" disabled={page === pages} onClick={() => onChange(page + 1)} aria-label={t("aNextPage")}><Anim name={next} size={18} interaction="hover-replay" /></button>
    </nav>
  );
}
