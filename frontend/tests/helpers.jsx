import { vi, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/react";

afterEach(cleanup); // remove the previous test's page from the document
import { MemoryRouter } from "react-router-dom";

// jsdom has no matchMedia / scrollTo; lottie needs a canvas
globalThis.matchMedia = window.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {} });
window.scrollTo = () => {};
vi.mock("lottie-web/build/player/lottie_light", () => ({ default: { loadAnimation: () => ({ destroy() {} }) } }));

// Mount the whole app at a path, as a given logged-in user. Modules are re-imported so the mock "database" starts fresh.
export async function mountApp(path, user, users) {
  localStorage.clear(); vi.resetModules();
  if (users) localStorage.setItem("sk_users2", JSON.stringify(users));
  if (user) localStorage.setItem("sk_user", JSON.stringify(user));
  const [{ default: App }, { LangProvider }, { ThemeProvider }, { ToastProvider }, { AuthProvider }, { ConfirmProvider }] = await Promise.all([
    import("../src/App.jsx"), import("../src/context/LangContext.jsx"), import("../src/context/ThemeContext.jsx"), import("../src/context/ToastContext.jsx"), import("../src/context/AuthContext.jsx"), import("../src/context/ConfirmContext.jsx"),
  ]);
  return render(<MemoryRouter initialEntries={[path]}><LangProvider><ThemeProvider><ToastProvider><AuthProvider><ConfirmProvider><App /></ConfirmProvider></AuthProvider></ToastProvider></ThemeProvider></LangProvider></MemoryRouter>);
}
