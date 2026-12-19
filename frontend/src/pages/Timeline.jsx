import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { api } from "../api";
import { useAuth } from "../context/AuthContext";
import { useLang } from "../context/LangContext";
import { Tabs } from "../components/Ui";
import FeedItem from "../components/FeedItem";
import Composer from "../components/Composer";
import { usePaged } from "../components/Pager";

// "Skillora Deals": the public timeline of client needs and talent offers.
export default function Timeline() {
  const { user } = useAuth(), { t } = useLang(), [items, setItems] = useState(null), [tab, setTab] = useState("all"), draft = useLocation().state?.draft; // a draft can come from the smart match page
  const load = () => api.feed({ kind: tab === "all" ? "" : tab }).then(setItems);
  useEffect(() => { load(); }, [tab]);
  const { items: page, pager } = usePaged(items || [], 7, tab);
  return (
    <div style={{ maxWidth: 760, margin: "0 auto" }}>
      <h1>{t("nTimeline")}</h1><p className="mute">{t("tlSub")}</p>
      {user && user.role !== "admin" ? <Composer onDone={load} init={draft} /> : !user && <div className="notice">{t("tlLogin")} <Link className="lnk" to="/login">{t("login")}</Link></div>}
      <Tabs value={tab} onChange={setTab} items={[["all", t("all")], ["need", t("tabNeeds")], ["offer", t("tabOffers")]]} />
      {page.map((i) => <FeedItem key={i.kind + i.id} item={i} onChange={load} />)}
      {pager}
    </div>
  );
}
