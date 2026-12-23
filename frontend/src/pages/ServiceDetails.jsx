import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../context/AuthContext";
import { useLang } from "../context/LangContext";
import { useToast } from "../context/ToastContext";
import { useConfirm } from "../context/ConfirmContext";
import Art from "../components/Art";
import Ring from "../components/Ring";
import Media from "../components/Media";
import Anim from "../components/Anim";
import TrText from "../components/TrText";

// A talent's service post. Everyone can see it and its view count. The owner and the admin can edit or delete it.
export default function ServiceDetails() {
  const { id } = useParams(), { t, pick, nm, fmt, money } = useLang(), { user } = useAuth(), toast = useToast(), confirm = useConfirm(), nav = useNavigate(), [s, setS] = useState(null);
  useEffect(() => { setS(null); api.viewService(id).then(() => api.service(id)).then(setS).catch(() => setS(false)); }, [id]);
  if (s === false) return <div className="notice">{t("errPerm")}</div>;
  if (!s) return <p className="mute">{t("loading")}</p>;
  const manage = user && (user.role === "admin" || user.email === s.by);
  const hasVisualMedia = s.media?.some((m) => m.kind === "image" || m.kind === "video");
  const del = async () => { if (!(await confirm(t("confirmDel"), { tone: "danger" }))) return; try { await api.deleteService(s.id); toast(t("saved")); nav("/explore"); } catch (x) { toast(t(x.message)); } };
  return (
    <div className="det">
      <div>
        {s.hiddenByBan && <div className="notice ban" role="status"><b>{t("hiddenBan")}</b> · {t("hiddenBanNote")}</div>}
        {hasVisualMedia
          ? <Media items={s.media} />
          : <Art hue={s.hue} cat={s.cat} src={`/images/service-${s.id}.jpg`} style={{ height: 260, borderRadius: 16 }} />}
        <h1 dir="auto" style={{ margin: "18px 0 8px" }}>{pick(s)}</h1>
        {s.desc && <TrText text={s.desc} />}
        {!hasVisualMedia && <Media items={s.media} />}
        <div className="row"><span className="av">{s.av ? <img src={s.av} alt="" /> : nm(s)[0]}</span><span>{t("by")} <Link className="lnk" to={user?.email === s.by ? "/profile" : `/u/${encodeURIComponent(s.by)}`}>{nm(s)}</Link></span><span className="mute"><Anim name="star" size={14} interaction="click-toggle" active strokeColor="#f5a623" fillColor="#f5a623" /> {fmt(s.rt)} · {fmt(s.jobs)} {t("jobs")} · {fmt(s.views)} {t("views")}</span></div>
      </div>
      <aside>
        <div className="bx row sp">
          <div><p className="mute" style={{ margin: 0 }}>{t("startingFrom")}</p><p className="price" style={{ margin: 0, fontSize: "1.6rem" }}>{money(s.price)}</p></div>
          <div className="row"><Ring n={s.trust} fmt={fmt} /><span className="mute">{t("ts")}</span></div>
        </div>
        {(!user || user.role === "client") && <Link to={`/order/new/${s.id}`} className="btn v">{t("startO")}</Link>}
        {manage && <div className="row"><Link className="btn g" to={`/talent/services/${s.id}/edit`}>{t("editJob")}</Link><button type="button" className="btn g" onClick={del}>{t("delete")}</button></div>}
      </aside>
    </div>
  );
}
