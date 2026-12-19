import { useEffect, useState } from "react";
import { useLang } from "../context/LangContext";
import Select from "./Select";
import { PAYOUT, TIERS, commissionOf, payoutFee, tierOf } from "../utils";

// Shows the platform commission tiers and calculates what is deducted from the talent's price, plus the transfer fee of the payout method.
export default function CommissionCalc({ price, onResult }) {
  const { t, money, fmt } = useLang(), [m, setM] = useState(PAYOUT[0].k), [busy, setBusy] = useState(false), [res, setRes] = useState(null);
  useEffect(() => { setRes(null); onResult?.(null); }, [price, m]);
  const calc = () => {
    setBusy(true);
    setTimeout(() => {
      const method = PAYOUT.find((x) => x.k === m), tier = tierOf(price), fee = commissionOf(price), tf = payoutFee(method, price - fee);
      const r = { tier, fee, tf, net: price - fee - tf }; setRes(r); setBusy(false); onResult?.(r);
    }, 900);
  };
  const ok = price > 0;
  return (
    <div className="calc">
      <div className="fld" style={{ margin: "10px 0" }}><label>{t("payoutM")}</label><Select value={m} onChange={setM} options={PAYOUT.map((x) => [x.k, t(x.k)])} /></div>
      <button type="button" className="btn g" onClick={calc} disabled={!ok || busy}>{busy && <span className="spin" aria-hidden="true" />}{t("calcBtn")}</button>
      {res && <div className="notice" style={{ marginTop: 10 }}>
        <div className="row sp"><span>{t("price")}</span><b>{money(price)}</b></div>
        <div className="row sp"><span>{t("platformFee")} ({fmt(Math.round(res.tier.pct * 100))}%)</span><b>- {money(res.fee)}</b></div>
        <div className="row sp"><span>{t("transferFee")}</span><b>- {money(res.tf)}</b></div>
        <div className="row sp" style={{ borderTop: "1px solid var(--line)", paddingTop: 6, marginTop: 6 }}><span>{t("youReceive")}</span><b className="price">{money(res.net)}</b></div>
        <p className="mute" style={{ margin: "6px 0 0", fontSize: ".8rem" }}>{t("feesNote")}</p></div>}
    </div>
  );
}
