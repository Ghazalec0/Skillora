import { createContext, useContext, useEffect, useRef, useState } from "react";
import { useLang } from "./LangContext";
import { auth } from "../api/auth";

const Ctx = createContext(null);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null), [loading, setLoading] = useState(true), [pending, setPending] = useState(null), [banInfo, setBanInfo] = useState(null);
  // On first load ask the backend who the current user is (the cookie is sent automatically)
  useEffect(() => { auth.me().then(setUser).catch(() => setUser(null)).finally(() => setLoading(false)); }, []);
  // The name and the city of the person come from the server in the language of the page, so they are loaded again when the language changes
  const { lang } = useLang(), firstLang = useRef(true);
  useEffect(() => { if (firstLang.current) { firstLang.current = false; return; } if (user) auth.me().then(setUser).catch(() => {}); }, [lang]); // eslint-disable-line react-hooks/exhaustive-deps
  // The session ended (expired, password changed, or the account was banned): back to the signed-out state
  useEffect(() => { const out = () => setUser(null); window.addEventListener("sk:session-ended", out); return () => window.removeEventListener("sk:session-ended", out); }, []);

  const login = async (email, pw, rm) => {
    setBanInfo(null);
    const r = await auth.login(email, pw, rm);
    if (r.banned) { setBanInfo(r.banned); return "banned"; } // { reason, until, permanent }
    if (r.needVerify) { setPending({ email: r.email }); return "verify"; }
    setUser(r.user); return "ok";
  };
  const social = async (provider) => {
    setBanInfo(null);
    const r = await auth.social(provider);
    if (r.banned) { setBanInfo(r.banned); return "banned"; }
    setUser(r.user); return "ok";
  };
  const register = async (d) => { await auth.register(d); setPending({ email: d.email.trim().toLowerCase() }); };
  const verify = async (code) => { const u = await auth.verify(pending.email, code); setPending(null); setUser(u); return u; };
  const logout = async () => { await auth.logout(); setUser(null); };
  const saveProfile = async (p) => setUser(await auth.saveProfile(p, { ...user, ...p }));
  const changePassword = (oldPw, newPw) => auth.changePassword(oldPw, newPw);
  return <Ctx.Provider value={{ user, loading, pending, banInfo, login, social, register, verify, logout, saveProfile, changePassword }}>{children}</Ctx.Provider>;
}
