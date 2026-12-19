import { createContext, useContext, useEffect, useState } from "react";
import { LS } from "../utils";

const Ctx = createContext(null);
export const useTheme = () => useContext(Ctx);

// theme === null means "follow the device setting"
export function ThemeProvider({ children }) {
  const [theme, setTheme] = useState(() => LS.get("theme", null));
  useEffect(() => { const d = document.documentElement; if (theme) { d.dataset.theme = theme; LS.set("theme", theme); } else delete d.dataset.theme; }, [theme]);
  // "dark" is the theme actually shown (the user's choice, or the device setting when no choice was made)
  const [sys, setSys] = useState(() => matchMedia("(prefers-color-scheme: dark)").matches);
  useEffect(() => { const m = matchMedia("(prefers-color-scheme: dark)"), f = (e) => setSys(e.matches); m.addEventListener("change", f); return () => m.removeEventListener("change", f); }, []);
  const dark = theme ? theme === "dark" : sys;
  const toggle = () => setTheme(dark ? "light" : "dark");
  return <Ctx.Provider value={{ theme, dark, toggle }}>{children}</Ctx.Provider>;
}
