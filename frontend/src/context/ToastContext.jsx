import { createContext, useContext, useRef, useState } from "react";

const Ctx = createContext(() => {});
export const useToast = () => useContext(Ctx);

export function ToastProvider({ children }) {
  const [msg, setMsg] = useState(""), [on, setOn] = useState(false), h = useRef();
  const toast = (m) => { setMsg(m); setOn(true); clearTimeout(h.current); h.current = setTimeout(() => setOn(false), 2600); };
  return <Ctx.Provider value={toast}>{children}<div className={"toast" + (on ? " on" : "")} role="status">{msg}</div></Ctx.Provider>;
}
