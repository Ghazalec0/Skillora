import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, HashRouter } from "react-router-dom";
import App from "./App.jsx";
import { LangProvider } from "./context/LangContext.jsx";
import { ThemeProvider } from "./context/ThemeContext.jsx";
import { ToastProvider } from "./context/ToastContext.jsx";
import { AuthProvider } from "./context/AuthContext.jsx";
import { ConfirmProvider } from "./context/ConfirmContext.jsx";
import "./styles.css";
import { loadCats } from "./mock/data";

// HashRouter is used for the static preview build. Normal deployments use BrowserRouter.
const Router = import.meta.env.VITE_HASH_ROUTER === "true" ? HashRouter : BrowserRouter;

loadCats().finally(() => ReactDOM.createRoot(document.getElementById("root")).render(
  <Router>
    <LangProvider><ThemeProvider><ToastProvider><AuthProvider><ConfirmProvider><App /></ConfirmProvider></AuthProvider></ToastProvider></ThemeProvider></LangProvider>
  </Router>
));


