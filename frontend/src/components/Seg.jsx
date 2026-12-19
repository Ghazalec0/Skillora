// Two (or more) choices inside one glass "cylinder". A blob of liquid slides to the chosen side with a soft slosh.
// options: [[value, label, optional description], ...]. The radios stay in the form, so FormData still gets the value.
export default function Seg({ name, options, value, onChange, big = false }) {
  const i = Math.max(0, options.findIndex((o) => o[0] === value));
  return (
    <div className={"seg" + (big ? " big" : "")} style={{ "--n": options.length, "--i": i }} role="radiogroup">
      <span className="seg-thumb" aria-hidden="true"><i key={i} /></span>
      {options.map(([v, l, d]) => (
        <label key={v} className={v === value ? "on" : ""}>
          <input type="radio" name={name} value={v} checked={v === value} onChange={() => onChange(v)} />
          <b>{l}</b>{d && <span>{d}</span>}
        </label>))}
    </div>
  );
}
