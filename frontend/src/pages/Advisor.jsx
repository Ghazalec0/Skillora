import { Fragment, useEffect, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { advisor } from "../api/advisor";
import { useAuth } from "../context/AuthContext";
import { useLang } from "../context/LangContext";
import { useConfirm } from "../context/ConfirmContext";
import Anim from "../components/Anim";

// Skillora Advisor: a chat with an AI (Claude, ChatGPT or Gemini, chosen on the server) that knows the platform
// rules and the real services, so it can suggest a service, help write a brief or estimate a budget.

const MAX = 2000;
const OLD_SHARED_KEY = "sk_advisor"; // older versions kept ONE chat for everybody in sessionStorage: it is removed

// Small, safe markdown: **bold**, [text](/link), "- " lists and line breaks. No HTML is ever injected.
function inline(text, key) {
  const out = [], re = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g; let last = 0, m, i = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1]) out.push(<b key={key + "b" + i++}>{m[1]}</b>);
    else if (m[3].startsWith("/")) out.push(<Link key={key + "l" + i++} className="lnk" to={m[3]}>{m[2]}</Link>);
    else if (/^https?:\/\//.test(m[3])) out.push(<a key={key + "a" + i++} className="lnk" href={m[3]} target="_blank" rel="noopener noreferrer">{m[2]}</a>);
    else out.push(m[2]);
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}
function Rich({ text }) {
  const blocks = [], lines = text.replace(/\r/g, "").split("\n"); let list = null;
  lines.forEach((line, n) => {
    const li = line.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)$/);
    if (li) { (list ||= []).push(<li key={n}>{inline(li[1], n)}</li>); return; }
    if (list) { blocks.push(<ul key={"u" + n}>{list}</ul>); list = null; }
    const h = line.match(/^#{1,4}\s+(.*)$/);
    if (h) blocks.push(<p key={n}><b>{inline(h[1], n)}</b></p>);
    else if (line.trim()) blocks.push(<p key={n}>{inline(line, n)}</p>);
  });
  if (list) blocks.push(<ul key="u-end">{list}</ul>);
  return <>{blocks.map((b, i) => <Fragment key={i}>{b}</Fragment>)}</>;
}

// "Today / Yesterday / Earlier" groups for the history list
const dayGroup = (at) => {
  const d0 = new Date(); d0.setHours(0, 0, 0, 0);
  const day = 86400000;
  return at >= d0.getTime() ? "advToday" : at >= d0.getTime() - day ? "advYesterday" : "advEarlier";
};

export default function Advisor() {
  const { user } = useAuth(), { t, ar } = useLang(), loc = useLocation(), confirm = useConfirm();
  const owner = user?.email || "";
  const [msgs, setMsgs] = useState([]), [chatId, setChatId] = useState(null), [chats, setChats] = useState(null), [drawer, setDrawer] = useState(false);
  const [text, setText] = useState(""), [busy, setBusy] = useState(false), [err, setErr] = useState(""), [status, setStatus] = useState(null);
  const end = useRef(), box = useRef(), input = useRef();
  useEffect(() => { advisor.status().then(setStatus); try { sessionStorage.removeItem(OLD_SHARED_KEY); } catch { /* private mode */ } }, []);
  // Every account has its own history: it is loaded for the signed-in user, and cleared when someone else signs in
  useEffect(() => {
    setMsgs([]); setChatId(null); setErr(""); setChats(null);
    if (owner) advisor.list(owner).then(setChats).catch(() => setChats([]));
  }, [owner]);
  useEffect(() => { end.current?.scrollIntoView({ block: "end", behavior: "smooth" }); }, [msgs, busy]);

  const ask = async (q) => {
    q = (q ?? text).trim();
    if (!q || busy) return;
    setMsgs((m) => [...m, { role: "user", content: q.slice(0, MAX) }]); setText(""); setErr(""); setBusy(true);
    try {
      const r = await advisor.chat(owner, q.slice(0, MAX), chatId, ar);
      setMsgs((m) => [...m, { role: "assistant", content: r.text }]);
      if (r.chatId && r.chatId !== chatId) setChatId(r.chatId);
      // the conversation moves to the top of the history
      setChats((list) => [{ id: r.chatId, title: r.title, at: Date.now() }, ...(list || []).filter((c) => c.id !== r.chatId)]);
    } catch (x) {
      setErr(x.message || "errAdvisorFail");
    } finally { setBusy(false); input.current?.focus(); }
  };
  // A failed question is not stored on the server, so trying again simply sends it again
  const retry = () => { const last = msgs[msgs.length - 1]; if (last?.role === "user") { setMsgs(msgs.slice(0, -1)); ask(last.content); } };
  const newChat = () => { if (busy) return; setMsgs([]); setChatId(null); setErr(""); setDrawer(false); };
  const open = async (id) => {
    if (busy || id === chatId) { setDrawer(false); return; }
    try { const c = await advisor.get(owner, id); if (c) { setMsgs(c.messages || []); setChatId(id); setErr(""); } } catch { setErr("errAdvisorFail"); }
    setDrawer(false);
  };
  const remove = async (id, e) => {
    e.stopPropagation();
    if (!(await confirm(t("advDelConfirm"), { tone: "danger", title: t("advDelTitle") }))) return;
    try { await advisor.remove(owner, id); setChats((l) => (l || []).filter((c) => c.id !== id)); if (id === chatId) newChat(); } catch { setErr("errAdvisorFail"); }
  };
  const role = user?.role === "talent" ? "talent" : "client";
  const prompts = t(role === "talent" ? "advPromptsTalent" : "advPromptsClient");

  if (!user) return (
    <div className="adv-wrap"><div className="bx adv-gate">
      <span className="adv-logo" aria-hidden="true"><Anim name="chat" size={34} /></span>
      <h1>{t("nAdvisor")}</h1><p className="mute">{t("advSub")}</p>
      <Link className="btn" to="/login" state={{ from: loc.pathname }}>{t("advLogin")}</Link>
    </div></div>
  );

  const groups = ["advToday", "advYesterday", "advEarlier"].map((g) => [g, (chats || []).filter((c) => dayGroup(c.at) === g)]).filter(([, l]) => l.length);

  return (
    <div className="adv-wrap has-side">
      <aside className={"bx adv-side" + (drawer ? " open" : "")} aria-label={t("advHistory")}>
        <button type="button" className="btn adv-newbtn" onClick={newChat} disabled={busy}>+ {t("advNew")}</button>
        <div className="adv-list">
          {chats && !chats.length && <p className="mute adv-empty">{t("advNoHistory")}</p>}
          {groups.map(([g, list]) => <div key={g}><h4>{t(g)}</h4>
            {list.map((c) => <div key={c.id} role="button" tabIndex={0} className={"adv-item" + (c.id === chatId ? " on" : "")} onClick={() => open(c.id)} onKeyDown={(e) => { if (e.key === "Enter") open(c.id); }}>
              <span dir="auto">{c.title || t("advNew")}</span>
              <button type="button" className="adv-del" aria-label={t("advDelete")} title={t("advDelete")} onClick={(e) => remove(c.id, e)}>×</button>
            </div>)}
          </div>)}
        </div>
      </aside>
      <div className="bx adv">
        <header className="adv-head">
          <span className="adv-logo" aria-hidden="true"><Anim name="chat" size={26} /></span>
          <div style={{ flex: 1, minWidth: 0 }}><h1>{t("nAdvisor")}</h1><small className="mute">{status?.enabled === false ? t("advOffShort") : t("advOnline")}</small></div>
          <button type="button" className="btn g sm adv-hist-btn" onClick={() => setDrawer((d) => !d)}>{t("advHistory")}</button>
          {msgs.length > 0 && <button type="button" className="btn g sm" onClick={newChat} disabled={busy}>{t("advNew")}</button>}
        </header>

        <div className="adv-msgs" ref={box} aria-live="polite">
          {status?.enabled === false && <div className="notice">{t("errAdvisorOff")}</div>}
          {!msgs.length && <div className="adv-hello">
            <p><b>{t("advHi").replace("{name}", (user.name || "").split(" ")[0])}</b></p>
            <p className="mute">{t("advSub")}</p>
            <div className="adv-chips">{Array.isArray(prompts) && prompts.map((p) => <button key={p} type="button" className="adv-chip" disabled={busy || status?.enabled === false} onClick={() => ask(p)}>{p}</button>)}</div>
          </div>}
          {msgs.map((m, i) => <div key={i} className={"adv-msg " + (m.role === "user" ? "me" : "ai")} dir="auto">{m.role === "user" ? m.content : <Rich text={m.content} />}</div>)}
          {busy && <div className="adv-msg ai typing" aria-label={t("advTyping")}><i /><i /><i /></div>}
          {err && !busy && <div className="adv-err" role="alert">{t(err)} <button type="button" className="lnk" onClick={retry}>{t("advRetry")}</button></div>}
          <span ref={end} />
        </div>

        <form className="adv-form" onSubmit={(e) => { e.preventDefault(); ask(); }}>
          <textarea ref={input} rows={1} value={text} maxLength={MAX} dir="auto" placeholder={t("advPh")} aria-label={t("advPh")}
            disabled={status?.enabled === false}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); ask(); } }} />
          <button className="btn" disabled={busy || !text.trim() || status?.enabled === false}>{t("send")}</button>
        </form>
        <p className="adv-note mute">{t("advNote")}</p>
      </div>
    </div>
  );
}
