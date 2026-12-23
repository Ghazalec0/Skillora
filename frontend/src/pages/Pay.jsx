import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import { useLang } from "../context/LangContext";
import { useToast } from "../context/ToastContext";
import Stepper from "../components/Stepper";
import PayMethods, { payError, payOptions } from "../components/PayMethods";
import { MIN_DEPOSIT } from "../utils";

// Payment: the client reads the policy, chooses how much to pay (at least a 25% deposit on the first payment), and completes the payment.
// The card details never touch our frontend: the backend creates a payment-provider session.
export default function Pay() {
  const { id } = useParams(), { t, pick, fmt, money } = useLang(), toast = useToast(), nav = useNavigate();
  const [o, setO] = useState(null), [ok, setOk] = useState(false), [err, setErr] = useState(""), [step, setStep] = useState(-1), [amount, setAmount] = useState("");
  const [methods, setMethods] = useState(null), [how, setHow] = useState({ method: "", phone: ""}), [going, setGoing] = useState(false);
  useEffect(() => { api.order(id).then((x) => { setO(x); setAmount(String(x.price - x.paid)); }); api.paymentMethods().then(setMethods); }, [id]);
  if (!o) return <p className="mute">{t("loading")}</p>;
  const due = o.price - o.paid, min = o.paid === 0 ? Math.ceil(o.price * MIN_DEPOSIT) : 1; if (due <= 0) return <div className="frm bx" style={{ maxWidth: 520 }}><h1>{t("payT")}</h1><div className="notice">{t("paid")}</div><button className="btn" onClick={() => nav("/orders")}>{t("orders")}</button></div>;
  const pay = async () => {
    if (!ok) return setErr("needAgree"); const a = +amount;
    if (!(a >= min && a <= due)) return setErr(a > due ? "errAmount" : "errDeposit");
    const bad = payError(how); if (bad) return setErr(bad);
    setErr("");
    if (methods?.sandbox) {
      // Demo mode: there is no provider page, the payment is simulated
      setStep(0); setTimeout(() => setStep(1), 800);
      return setTimeout(async () => { try { await api.payOrder(id, a, payOptions(how)); setStep(2); toast(t("paid")); setTimeout(() => nav("/orders"), 800); } catch (x) { setStep(-1); setErr(x.message); } }, 1600);
    }
    // Real payment: the person is sent to the provider's own page (Stripe, PayPal, Paymob). The order only becomes paid when the provider confirms.
    setGoing(true);
    try { await api.payOrder(id, a, payOptions(how)); } catch (x) { setGoing(false); setErr(x.message); }
  };
  return (
    <div className="frm bx" style={{ maxWidth: 520 }}>
      <h1>{t("payT")}</h1>
      <div className="row sp"><span dir="auto">{pick(o.service)}</span><span className="price">{money(o.price)}</span></div>
      {step < 0 ? <>
        <div className="calc"><label>{t("payAmount")} ({t("egp")})</label>
          <input type="number" step="1" min={min} max={due} value={amount} onChange={(e) => { setAmount(e.target.value); setErr(""); }} onBlur={() => setAmount(String(Math.min(due, Math.max(min, +amount || due))))} />
          <input type="range" min={min} max={due} step="1" value={amount || due} onChange={(e) => setAmount(e.target.value)} />
          <p className="mute" style={{ margin: 0, fontSize: ".85rem" }}>{o.paid === 0 ? t("depositNote").replace("{min}", money(min)) : t("remainingNote").replace("{n}", money(due))}</p>
          {+amount < due && +amount > 0 && <p className="mute" style={{ margin: 0, fontSize: ".85rem" }}>{t("leftAfter").replace("{n}", money(due - +amount))}</p>}</div>
        <PayMethods methods={methods} value={how} onChange={setHow} />
        <h3>{t("policyT")}</h3><ul>{t("policy").map((p) => <li key={p}>{p}</li>)}</ul>
        <label className="chk"><input type="checkbox" checked={ok} onChange={(e) => { setOk(e.target.checked); setErr(""); }} />{t("agree")}</label>
        <p className="err" role="alert">{err && t(err)}</p>
        <button className="btn" onClick={pay} disabled={going || !how.method}>{going ? t("payGoing") : t("payNow")}</button>
      </> : <Stepper steps={t("st").slice(0, 3)} i={step} />}
    </div>
  );
}
