import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../api";
import { useLang } from "../context/LangContext";
import { useToast } from "../context/ToastContext";
import Anim from "../components/Anim";

// Where Stripe, PayPal and Paymob send the person back to. The browser's word is never trusted:
// the server asks the provider whether the money really arrived, and only then is the order marked as paid.
const get = (k) => { try { return localStorage.getItem(k); } catch { return null; } };
const clear = () => { try { localStorage.removeItem("sk_pay_pid"); localStorage.removeItem("sk_pay_next"); } catch { /* private mode */ } };
const PAYMOB_KEYS = ["amount_cents", "created_at", "currency", "error_occured", "has_parent_transaction", "id", "integration_id", "is_3d_secure", "is_auth", "is_capture", "is_refunded", "is_standalone_payment", "is_voided", "order", "owner", "pending", "source_data_pan", "source_data_sub_type", "source_data_type", "success", "hmac"];

export default function PaymentResult() {
  const { t } = useLang(), toast = useToast(), nav = useNavigate(), [q] = useSearchParams();
  const [state, setState] = useState("checking"), tries = useRef(0), next = get("sk_pay_next") || "/orders";
  const pid = q.get("pid") || get("sk_pay_pid");

  useEffect(() => {
    let off = false, timer;
    if (!pid) { setState("failed"); return undefined; }
    // Paymob adds its own (signed) values to the address; the server checks the signature
    const paymob = Object.fromEntries(PAYMOB_KEYS.filter((k) => q.has(k)).map((k) => [k, q.get(k)]));
    const run = async () => {
      try {
        const r = await api.confirmPayment(pid, { ...(q.get("cancelled") ? { cancelled: true } : {}), ...(Object.keys(paymob).length ? { paymob } : {}) });
        if (off) return;
        if (r.status === "pending" && ++tries.current < 6) { setState("checking"); timer = setTimeout(run, 3000); return; }
        setState(r.status);
        if (r.status === "success") { clear(); toast(t("paid")); }
        if (r.status === "cancelled" || r.status === "failed") clear();
      } catch { if (!off) setState("failed"); }
    };
    run();
    return () => { off = true; clearTimeout(timer); };
  }, [pid]); // eslint-disable-line react-hooks/exhaustive-deps

  const again = () => { tries.current = 0; setState("checking"); nav(0); };
  return (
    <div className="frm bx pay-result" style={{ maxWidth: 480, textAlign: "center" }}>
      {state === "checking" && <><div className="pay-spin" aria-hidden="true" /><h1>{t("prChecking")}</h1><p className="mute">{t("prCheckingD")}</p></>}
      {state === "success" && <><span className="pay-ok" aria-hidden="true"><Anim name="tick" size={44} /></span><h1>{t("prOk")}</h1><p className="mute">{t("prOkD")}</p><Link className="btn" to={next} onClick={clear}>{t("prGo")}</Link></>}
      {state === "pending" && <><h1>{t("prPending")}</h1><p className="mute">{t("prPendingD")}</p><button className="btn" onClick={again}>{t("prRecheck")}</button><Link className="btn g" to={next}>{t("prGo")}</Link></>}
      {state === "cancelled" && <><h1>{t("prCancelled")}</h1><p className="mute">{t("prCancelledD")}</p><Link className="btn" to={next}>{t("prBack")}</Link></>}
      {state === "failed" && <><h1>{t("prFailed")}</h1><p className="mute">{t("prFailedD")}</p><Link className="btn" to={next}>{t("prBack")}</Link></>}
    </div>
  );
}
