import { useEffect, useRef, useState } from "react";
import { api } from "../api";
import { useAuth } from "../context/AuthContext";
import { useLang } from "../context/LangContext";
import TrText from "./TrText";
import { fdate } from "../utils";
import Anim from "./Anim";

// The communication channel between the client and the talent (one thread per order or job). Socket.io in production.
export default function Chat({ thread, title }) {
  const { user } = useAuth(), { t, ar } = useLang(), [msgs, setMsgs] = useState([]), end = useRef();
  const load = () => api.chat(thread).then(setMsgs);
  useEffect(() => { load(); }, [thread]);
  // With the real backend new messages are fetched every few seconds (the demo data has no other person writing)
  useEffect(() => {
    if (import.meta.env.VITE_USE_MOCK !== "false") return;
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, [thread]);
  useEffect(() => { end.current?.scrollIntoView({ block: "nearest" }); }, [msgs]);
  return (
    <div className="bx chatbox"><h3 className="row" style={{ gap: 8 }}><Anim name="chat" size={22} interaction="hover-replay" /> {title}</h3>
      <div className="msgs">{msgs.length ? msgs.map((m, i) => <div key={i} className={"msg" + (m.f === user.role ? " me" : "")}><small>{m.n} · {fdate(m.at, ar)}</small><TrText as="span" text={m.text} /></div>) : <p className="mute">{t("noMsgs")}</p>}<span ref={end} /></div>
      <form className="row" onSubmit={async (e) => { e.preventDefault(); const f = e.target; if (!f.text.value.trim()) return; await api.send(thread, f.text.value.trim()); f.reset(); load(); }}>
        <input name="text" style={{ flex: 1 }} placeholder={t("message")} /><button className="btn v">{t("send")}</button></form>
    </div>
  );
}
