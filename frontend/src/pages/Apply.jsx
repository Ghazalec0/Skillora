import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";
import { CATS } from "../mock/data";
import { useAuth } from "../context/AuthContext";
import { useLang } from "../context/LangContext";
import { useToast } from "../context/ToastContext";
import { Badge, stKind } from "../components/Ui";
import Select from "../components/Select";
import CatIcon from "../components/CatIcon";
import { PHONE, fileOk, nameOk } from "../utils";

// Talent join request. Instead of the ID number and two card photos, we ask for one photo of the person's face next to the ID card (private, admin-only).
export default function Apply() {
  const { user, saveProfile } = useAuth(), { t, ar } = useLang(), nav = useNavigate(), toast = useToast();
  const [prev, setPrev] = useState(undefined), [job, setJob] = useState("design"), [err, setErr] = useState(""), [busy, setBusy] = useState(false);
  useEffect(() => { api.myApplication().then(setPrev).catch(() => setPrev(null)); }, []);
  if (prev === undefined) return <p className="mute">{t("loading")}</p>;
  if (user.tstatus === "pending" || user.tstatus === "approved") return <div className="frm bx"><h1>{t("applyT")}</h1><Badge kind={stKind(user.tstatus)}>{t("ast")[user.tstatus]}</Badge><p className="mute">{t("pendingMsg")}</p></div>;
  const submit = async (e) => {
    e.preventDefault(); setErr(""); const f = e.target, v = (n) => (f[n]?.value || "").trim(); // "other" only exists when the job is "other"
    if (!nameOk(v("name"))) return setErr(t("errName4")); if (!PHONE.test(v("phone"))) return setErr(t("errPhone"));
    if (job === "other" && !v("other")) return setErr(t("errJob")); if (v("bio").length < 20) return setErr(t("errBio"));
    const s = f.selfie.files[0]; if (!fileOk(s, 10)) return setErr(t("errSelfie"));
    if (!f.agree.checked) return setErr(t("errTerms"));
    setBusy(true);
    try {
      await api.submitApplication({ name: v("name"), phone: v("phone"), job, other: v("other"), bio: v("bio"), selfie: s.name, extra: [...f.extra.files].map((x) => x.name), files: { selfie: s, extra: [...f.extra.files] } });
    } catch (e2) {
      const msg = e2?.response?.data?.message || e2?.response?.data?.error || e2?.message || "errPerm";
      setErr(t(msg) === msg ? msg : t(msg));
      setBusy(false);
      return;
    }
    try { await saveProfile({ tstatus: "pending" }); } catch { /* the request is already saved on the backend */ }
    toast(t("appSent")); nav("/profile");
  };
  return (
    <form className="frm bx" style={{ maxWidth: 560 }} onSubmit={submit} noValidate>
      <h1>{t("applyT")}</h1><p className="mute" style={{ margin: 0 }}>{t("applyD")}</p>
      {user.tstatus === "rejected" && prev?.reason && <div className="notice" style={{ color: "var(--bad)" }}><b>{t("ast").rejected}:</b> {prev.reason}</div>}
      <div className="fld"><label>{t("fullName4")}</label><input name="name" autoComplete="name" /></div>
      <div className="fld"><label>{t("phone")}</label><input name="phone" inputMode="tel" placeholder="01XXXXXXXXX" /></div>
      <div className="fld"><label>{t("job")}</label><Select value={job} onChange={setJob} options={[...CATS.map((c) => [c[0], ar ? c[3] : c[2], <CatIcon cat={c[0]} size={22} />]), ["other", t("others")]]} /></div>
      {job === "other" && <div className="fld"><label>{t("otherJob")}</label><input name="other" /></div>}
      <div className="fld"><label>{t("bio")}</label><textarea name="bio" maxLength={500} /></div>
      <div className="fld"><label>{t("selfieId")}</label><input name="selfie" type="file" accept="image/*" /><span className="mute" style={{ fontSize: ".85rem" }}>{t("selfieHint")}</span></div>
      <div className="fld"><label>{t("extraFiles")}</label><input name="extra" type="file" multiple accept="image/*,.pdf" /></div>
      <p className="mute" style={{ margin: 0, fontSize: ".85rem" }}>{t("privacyNote")}</p>
      <label className="chk"><input type="checkbox" name="agree" />{t("consent")}</label>
      <p className="err" role="alert">{err}</p><button className="btn" disabled={busy}>{busy ? t("loading") : t("submitApp")}</button>
    </form>
  );
}