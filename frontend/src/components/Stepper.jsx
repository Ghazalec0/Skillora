import Anim from "./Anim";
// Vertical progress: dots joined by a line that fills as the steps are completed. steps: labels, i: index of the current step.
export default function Stepper({ steps, i }) {
  return (
    <ol className="vs">
      {steps.map((s, j) => <li key={s} className={(j <= i ? "d" : "") + (j < i ? " f" : "") + (j === i && i < steps.length - 1 ? " c" : "")}><span className="dot">{j <= i && <Anim name="tick" size={18} interaction="click-replay" autoplay loop={false} strokeColor="currentColor" />}</span><span className="lbl">{s}</span></li>)}
    </ol>
  );
}
