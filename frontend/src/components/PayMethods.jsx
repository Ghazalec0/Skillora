import { useEffect } from "react";
import { useLang } from "../context/LangContext";
import { PHONE } from "../utils";

// "How do you want to pay?": the ways this server really supports (Paymob card and wallet, Stripe, PayPal).
// value = { method, phone }. The parent only needs to know the chosen method (and the wallet phone number).
const ICON = {
  card: <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="2.5" y="5" width="19" height="14" rx="2.5" /><path d="M2.5 10h19M6.5 15h4" /></svg>,
  wallet: <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="7" y="2.5" width="10" height="19" rx="2.5" /><path d="M11 18.5h2" /></svg>,
  stripe: <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9.5" /><path d="M2.8 9h18.4M2.8 15h18.4M12 2.5c2.6 2.7 3.9 5.9 3.9 9.5s-1.3 6.8-3.9 9.5c-2.6-2.7-3.9-5.9-3.9-9.5S9.4 5.2 12 2.5Z" /></svg>,
  paypal: <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 21 9.2 6.5C9.3 5.6 10 5 10.9 5H15c2.8 0 4.3 1.6 3.8 4.2-.5 2.9-2.6 4.3-5.2 4.3h-2.1l-.8 5" /></svg>,
};
const ORDER = ["card", "wallet", "stripe", "paypal"];

export default function PayMethods({ methods, value, onChange }) {
  const { t } = useLang();
  const list = methods ? ORDER.filter((m) => methods[m]) : [];
  // the first available method is chosen by default
  useEffect(() => { if (list.length && !list.includes(value.method)) onChange({ ...value, method: list[0] }); }, [methods]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!methods) return null;
  if (!list.length) return <p className="notice">{t("payNoMethods")}</p>;
  return (
    <fieldset className="pay-methods">
      <legend>{t("payHow")}</legend>
      <div className="pm-grid">
        {list.map((m) => (
          <label key={m} className={"pm" + (value.method === m ? " on" : "")}>
            <input type="radio" name="pay-method" value={m} checked={value.method === m} onChange={() => onChange({ ...value, method: m })} />
            <span className="pm-ic">{ICON[m]}</span>
            <span className="pm-tx"><b>{t("pm_" + m)}</b><small>{t("pmd_" + m)}</small></span>
          </label>
        ))}
      </div>
      {value.method === "wallet" && <div className="fld" style={{ marginTop: 10 }}>
        <label>{t("payWalletPhone")}</label>
        <input inputMode="tel" placeholder="01XXXXXXXXX" value={value.phone || ""} onChange={(e) => onChange({ ...value, phone: e.target.value.trim() })} />
      </div>}
      {value.method === "paypal" && <p className="mute" style={{ margin: "8px 0 0", fontSize: ".85rem" }}>{t("payPaypalNote")}</p>}
    </fieldset>
  );
}
export const payError = (v) => (v.method === "wallet" && !PHONE.test(v.phone || "") ? "errPhone" : "");
export const payOptions = (v) => ({ method: v.method, ...(v.method === "wallet" ? { phone: v.phone } : {}) });
