export default function Ring({ n, fmt = (x) => x }) { return <div className="ring" style={{ "--p": n }}><b>{fmt(n)}</b></div>; }
