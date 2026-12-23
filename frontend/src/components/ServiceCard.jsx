import { Link } from "react-router-dom";
import Art from "./Art";
import { MediaPreview } from "./Media";
import { useLang } from "../context/LangContext";
import { Badge } from "./Ui";

export default function ServiceCard({ s }) {
  const { t, pick, nm, fmt, money } = useLang();
  return (
    <Link to={`/service/${s.id}`} className={"sv" + (s.hiddenByBan ? " hidden-ban" : "")}>
      {s.media?.some((m) => m.kind === "image" || m.kind === "video")
        ? <MediaPreview items={s.media} />
        : <Art hue={s.hue} cat={s.cat} src={`/images/service-${s.id}.jpg`} />}
      <div className="bd">
        {s.hiddenByBan && <Badge kind="bad">{t("hiddenBan")}</Badge>}<h3 dir="auto">{pick(s)}</h3>
        <div className="row"><span className="av">{s.av ? <img src={s.av} alt="" /> : nm(s)[0]}</span><span className="mute">{nm(s)}</span><span className="pill">{fmt(s.trust)}</span></div>
        <p className="mute views">{fmt(s.views)} {t("views")}</p>
        <p className="price" style={{ margin: "10px 0 0" }}><small className="mute">{t("startingFrom")}</small> {money(s.price)}</p>
      </div>
    </Link>
  );
}
