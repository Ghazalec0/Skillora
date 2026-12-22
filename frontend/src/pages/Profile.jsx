import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { api } from "../api";
import { GOVS, AREAS } from "../mock/data";
import { useAuth } from "../context/AuthContext";
import { useLang } from "../context/LangContext";
import TrText from "../components/TrText";
import { useTheme } from "../context/ThemeContext";
import { useToast } from "../context/ToastContext";
import { Avatar, Badge, Tabs, stKind } from "../components/Ui";
import Stars from "../components/Stars";
import FeedItem from "../components/FeedItem";
import Composer from "../components/Composer";
import Select from "../components/Select";
import { usePaged } from "../components/Pager";
import { SUPPORT_WHATSAPP, fdate, fileOk, readFile, strength, pwOk, compressImage } from "../utils";
import Anim from "../components/Anim";
import AvatarCrop from "../components/AvatarCrop";

const WA = <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path fill="#fff" d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.200z" /><path fill="#fff" d="M16.500 14.400c-.2-.1-1.400-.7-1.600-.8-.2-.1-.4-.1-.5.100l-.7.900c-.1.100-.3.200-.5.100a6.600 6.600 0 0 1-2.200-1.700 7.300 7.300 0 0 1-1.400-2.100c0-.2 0-.3.100-.4l.4-.5.1-.4-.7-1.600c-.2-.4-.4-.3-.5-.3h-.5c-.2 0-.4.1-.6.300-.5.500-.9 1.200-.9 2 0 .800.300 1.600.8 2.300 1 1.500 2.400 2.700 4 3.400.9.400 1.700.6 2.400.5.7-.1 1.600-.7 1.800-1.400.2-.7.2-1.200.1-1.300z" /></svg>;

// "My Profile" (like a social profile) and the public profile of any user (/u/:email): posts, work with ratings, reviews, and (own profile) settings.
export default function Profile() {
  const { email } = useParams(), { user, saveProfile, changePassword } = useAuth(), { t, ar, lang, setLang, fmt } = useLang(), { toggle, dark } = useTheme(), toast = useToast();
  const me = !!user && (!email || decodeURIComponent(email) === user.email), key = me ? user.email : decodeURIComponent(email || "");
  const [d, setD] = useState(null), [cropSrc, setCropSrc] = useState(""), [tab, setTab] = useState("posts"), [gov, setGov] = useState(""), [area, setArea] = useState(""), [err, setErr] = useState(""), [pwErr, setPwErr] = useState("");
  const load = () => api.profileOf(key).then(setD).catch(() => setD(false));
  useEffect(() => { setD(null); setTab("posts"); load(); }, [key]);
  useEffect(() => { if (user) { setGov(user.city || ""); setArea(user.area || ""); } }, [user?.city, user?.area]);
  const posts = usePaged(d ? d.posts : [], 7, key), work = usePaged(d ? d.work : [], 7, key), revs = usePaged(d ? d.reviews : [], 7, key);
  if (d === false) return <div className="notice">{t("errPerm")}</div>;
  if (!d) return <p className="mute">{t("loading")}</p>;
  const u = me ? { ...d.user, ...user } : d.user, g = GOVS.find((x) => x[0] === u.city), a = (AREAS[u.city] || []).find((x) => x[0] === u.area), nm = ar && u.na ? u.na : u.name;
  const talent = u.role === "talent", admin = u.role === "admin"; // the admin profile is simple: posts and settings (photo, password, language, mode)
  const savePhoto = async (e) => { const f = e.target.files[0]; e.target.value = ""; if (!f) return; if (!fileOk(f, 10)) return setErr("errImg"); setErr(""); setCropSrc(await readFile(f)); };
  const removePhoto = async () => { await saveProfile({ avatar: "" }); toast(t("photoDeleted")); load(); };
  const saveInfo = async (e) => { e.preventDefault(); const f = e.target; await saveProfile({ name: f.pname.value.trim() || user.name, bio: f.bio.value, city: gov, area: AREAS[gov] ? area : "" }); toast(t("saved")); load(); };
  const savePw = async (e) => {
    e.preventDefault(); const f = e.target, n = f.nw.value;
    if (!pwOk(n)) return setPwErr("errPw"); if (n !== f.cf.value) return setPwErr("errMatch");
    try { await changePassword(f.old.value, n); setPwErr(""); f.reset(); toast(t("pwChanged")); } catch (x) { setPwErr(x.message); }
  };
  return (
    <div style={{ maxWidth: 860, margin: "0 auto" }}>
      <div className="bx prof-head">
        <Avatar user={{ ...u, name: nm }} size={96} />
        <div style={{ flex: 1 }}>
          <h1 style={{ fontSize: "1.6rem" }}>{nm}</h1>
          <div className="row" style={{ gap: 8 }}>{admin ? <Badge kind="ok">{t("adminTitle")}</Badge> : <><Badge kind={talent ? "ok" : "warn"}>{t(talent ? "roleTalent" : "roleClient")}</Badge>
            {d.stats.count ? <Stars v={d.stats.avg} n={d.stats.count} /> : <Badge>{t(talent ? "newTalent" : "newClient")}</Badge>}</>}
            {!admin && g && <span className="mute"><Anim name="pin" size={16} interaction="hover-replay" /> {ar ? g[2] : g[1]}{a ? ` · ${ar ? a[2] : a[1]}` : ""}</span>}
            {!admin && u.workType && <span className="mute">· {t(u.workType === "site" ? "wkSite" : "wkDigital")}</span>}</div>
          {u.bio && <TrText text={u.bio} style={{ margin: "8px 0 0" }} />}
        </div>
      </div>
      <Tabs value={tab} onChange={setTab} items={[["posts", t("profPosts")], ...(admin ? [] : [["work", t("profWork")], ["reviews", t("profReviews")]]), ...(me ? [["settings", t("profSettings")]] : [])]} />

      {tab === "posts" && <>
        {me && user.role !== "admin" && <Composer onDone={load} />}
        {d.posts.length === 0 && <p className="mute">{t("noPosts")}</p>}
        {posts.items.map((i) => <FeedItem key={i.kind + i.id} item={i} onChange={load} />)}{posts.pager}</>}

      {tab === "work" && <>
        {d.work.length === 0 && <p className="mute">{t("noWork")}</p>}
        {work.items.map((w) => <article className="bx" key={w.ref}><div className="row sp"><b dir="auto">{w.lang && ar ? w.titleAr : w.title}</b><span className="mute">{fdate(w.at, ar)}</span></div>
          <p className="mute" style={{ margin: "2px 0 6px" }}>{t("withP")} {w.other}</p>
          {w.review ? <div><Stars v={w.review.rating} /><TrText text={w.review.text} style={{ margin: "4px 0 0" }} /></div> : <span className="mute">{t("noReviewYet")}</span>}</article>)}{work.pager}</>}

      {tab === "reviews" && <>
        {d.reviews.length === 0 && <p className="mute">{t("noReviews")}</p>}
        {revs.items.map((r) => <article className="bx" key={r.id}><div className="row sp"><Link className="lnk" to={`/u/${encodeURIComponent(r.by)}`}><b>{r.bn}</b></Link><span className="mute">{fdate(r.at, ar)}</span></div><Stars v={r.rating} /><TrText text={r.text} style={{ margin: "4px 0 0" }} /></article>)}{revs.pager}</>}

      {cropSrc && <AvatarCrop src={cropSrc} onCancel={() => setCropSrc("")} onDone={async (url) => { setCropSrc(""); await saveProfile({ avatar: url }); toast(t("saved")); load(); }} />}
      {tab === "settings" && me && <>
        {admin && <div className="bx"><h3>{t("profInfo")}</h3>
          <div className="row"><Avatar user={user} size={64} /><label className="photo-btn">{t("changePhoto")}<input type="file" accept="image/*" hidden onChange={savePhoto} /></label>{user.avatar && <button type="button" className="photo-btn danger" onClick={removePhoto}>{t("deletePhoto")}</button>}</div>
          <p className="err" role="alert">{err && t(err)}</p></div>}
        {!admin && <form className="bx" onSubmit={saveInfo}><h3>{t("profInfo")}</h3>
          <div className="row"><Avatar user={user} size={64} /><label className="photo-btn">{t("changePhoto")}<input type="file" accept="image/*" hidden onChange={savePhoto} /></label>{user.avatar && <button type="button" className="photo-btn danger" onClick={removePhoto}>{t("deletePhoto")}</button>}</div>
          <p className="err" role="alert">{err && t(err)}</p>
          <div className="fld"><label>{t("nameL")}</label><input name="pname" defaultValue={user.name} /></div>
          <div className="fld"><label>{t("bio")}</label><textarea name="bio" maxLength={500} defaultValue={user.bio || ""} /></div>
          <div className="row"><div className="fld" style={{ flex: 1 }}><label>{t("govL")}</label><Select value={gov} onChange={(v) => { setGov(v); setArea(""); }} options={GOVS.map((x) => [x[0], ar ? x[2] : x[1]])} placeholder={t("govL")} /></div>
            {AREAS[gov] && <div className="fld" style={{ flex: 1 }}><label>{t("areaL")}</label><Select value={area} onChange={setArea} options={AREAS[gov].map((x) => [x[0], ar ? x[2] : x[1]])} placeholder={t("areaL")} /></div>}</div>
          <button className="btn" style={{ marginTop: 12 }}>{t("save2")}</button></form>}

        <form className="bx" onSubmit={savePw}><h3>{t("changePw")}</h3>
          <div className="fld"><label>{t("oldPw")}</label><input name="old" type="password" autoComplete="current-password" required /></div>
          <div className="fld"><label>{t("newPw")}</label><input name="nw" type="password" autoComplete="new-password" required /></div>
          <div className="fld"><label>{t("confirmPw")}</label><input name="cf" type="password" autoComplete="new-password" required /></div>
          <p className="err" role="alert">{pwErr && t(pwErr)}</p><button className="btn">{t("save2")}</button></form>

        <div className="bx"><h3>{t("settings")}</h3>
          <div className="row"><label>{t("language")}</label><Select value={lang} onChange={setLang} options={[["en", "English"], ["ar", "العربية"]]} />
            <button type="button" className="btn g" onClick={toggle}>{dark ? t("lightMode") : t("darkMode")}</button></div></div>

        {talent && <div className="bx"><div className="row sp"><b>{t("accStatus")}</b><Badge kind={stKind(user.tstatus)}>{t("ast")[user.tstatus || "none"]}</Badge></div>
          <div className="row" style={{ marginTop: 8 }}>{user.tstatus !== "approved" && user.tstatus !== "pending" && <Link className="btn" to="/apply">{t("applyNow")}</Link>}<Link className="btn v" to="/earnings">{t("nEarn")}</Link></div></div>}

        {!admin && <div className="bx"><div className="row sp"><b>{ar ? "محفظتي" : "My wallet"}</b><Link className="btn v" to="/wallet">{ar ? "الرصيد والدفعات" : "Balance & payments"}</Link></div></div>}
        {!admin && <div className="bx"><h3>{t("contactUs")}</h3><p className="mute">{t("contactUsD")}</p>
          <a className="btn wa" href={`https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(t("waText"))}`} target="_blank" rel="noopener noreferrer">{WA} {t("waBtn")}</a></div>}
      </>}
    </div>
  );
}
