import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { api } from "../api";
import { IDX } from "../utils";
import { useAuth } from "../context/AuthContext";
import { useLang } from "../context/LangContext";
import Stepper from "../components/Stepper";
import Chat from "../components/Chat";

// Order details with the communication channel between the client and the talent.
export default function OrderDetail() {
  const { id } = useParams(), { user } = useAuth(), { t, pick, money } = useLang(), [o, setO] = useState(null);
  useEffect(() => { api.order(id).then(setO); }, [id]);
  if (!o) return <p className="mute">{t("loading")}</p>;
  return (
    <div className="det">
      <div><div className="row sp"><h1 dir="auto">{pick(o.service)}</h1><span className="price">{money(o.price)}</span></div>
        {IDX[o.status] !== undefined ? <Stepper steps={t("orderSteps")} i={IDX[o.status]} /> : <div className="notice">{t("ost")[o.status]}</div>}</div>
      <Chat thread={"order-" + id} title={t(user.role === "client" ? "contactTalent" : "contactClient")} />
    </div>
  );
}
