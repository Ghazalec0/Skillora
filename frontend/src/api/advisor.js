import { web } from "./http";
import { USE_MOCK } from "./auth";
import { S, CATS } from "../mock/data";

// Skillora Advisor. Not wrapped in the loading tracker on purpose: an AI answer takes a few seconds
// and the page shows its own "typing" bubble instead of the full-screen loader.

const demoReply = (messages, ar) => {
  const q = (messages[messages.length - 1]?.content || "").toLowerCase();
  const hits = S.filter((s) => {
    const cat = CATS.find((c) => c[0] === s.cat) || [];
    return [s.en, s.ar, cat[2], cat[3]].some((v) => v && q.split(/\s+/).some((w) => w.length > 2 && v.toLowerCase().includes(w)));
  }).slice(0, 3);
  const list = hits.map((s) => `- [${ar ? s.ar : s.en}](/service/${s.id}) — ${s.price} ${ar ? "ج.م" : "EGP"}`).join("\n");
  return ar
    ? `ده رد تجريبي (وضع التجربة شغال من غير ذكاء اصطناعي).\n\n${hits.length ? `**خدمات ممكن تناسبك:**\n${list}` : "جرّب تكتب نوع الخدمة اللي محتاجها، زي **تصميم لوجو** أو **سباكة**."}\n\nفلوسك بتفضل محفوظة في الضمان لحد ما تأكد استلام الشغل.`
    : `This is a demo reply (demo mode runs without AI).\n\n${hits.length ? `**Services that may fit:**\n${list}` : "Try naming the service you need, like **logo design** or **plumbing**."}\n\nYour money stays in escrow until you confirm delivery.`;
};

// Demo mode keeps each user's conversations in the browser under THEIR e-mail, so two people on the same computer never share a chat.
const mem = (owner) => {
  const key = `sk_advisor:${(owner || "").toLowerCase()}`;
  const read = () => { try { return JSON.parse(localStorage.getItem(key)) || []; } catch { return []; } };
  const write = (v) => { try { localStorage.setItem(key, JSON.stringify(v.slice(0, 100))); } catch { /* private mode */ } };
  return { read, write };
};
const titleOf = (t) => { const x = t.replace(/\s+/g, " ").trim(); return x.length > 48 ? x.slice(0, 48) + "…" : x; };

export const advisor = USE_MOCK
  ? {
      status: async () => ({ enabled: true, demo: true }),
      list: async (owner) => mem(owner).read().map(({ id, title, at }) => ({ id, title, at })).sort((a, b) => b.at - a.at),
      get: async (owner, id) => mem(owner).read().find((c) => c.id === id) || null,
      remove: async (owner, id) => { const m = mem(owner); m.write(m.read().filter((c) => c.id !== id)); },
      chat: (owner, text, chatId, ar) => new Promise((resolve) => setTimeout(() => {
        const m = mem(owner), all = m.read();
        let c = all.find((x) => x.id === chatId);
        if (!c) { c = { id: "c" + Date.now(), title: titleOf(text), messages: [], at: 0 }; all.unshift(c); }
        const reply = demoReply([...c.messages, { role: "user", content: text }], ar);
        c.messages.push({ role: "user", content: text }, { role: "assistant", content: reply }); c.at = Date.now();
        m.write(all); resolve({ text: reply, chatId: c.id, title: c.title });
      }, 900)),
    }
  : {
      status: () => web.get("/advisor/status").then((r) => r.data.data).catch(() => ({ enabled: false })),
      list: () => web.get("/advisor/chats").then((r) => r.data.data),
      get: (_owner, id) => web.get(`/advisor/chats/${id}`).then((r) => r.data.data),
      remove: (_owner, id) => web.delete(`/advisor/chats/${id}`).then(() => {}),
      chat: (_owner, text, chatId) => web.post("/advisor/chat", { messages: [{ role: "user", content: text }], ...(chatId ? { chatId } : {}) }, { timeout: 60000 }).then((r) => r.data.data),
    };
