import { Component } from "react";
import { Link } from "react-router-dom";
import { useLang } from "../context/LangContext";

function Fallback() {
  const { t } = useLang();
  return (
    <div className="frm bx" style={{ textAlign: "center" }}>
      <h1>{t("oops")}</h1><p className="mute">{t("oopsD")}</p>
      <div className="row" style={{ justifyContent: "center" }}><button className="btn" onClick={() => location.reload()}>{t("reload")}</button><Link className="btn g" to="/">{t("back")}</Link></div>
    </div>
  );
}

// If a page crashes, show a friendly message instead of a blank white screen.
export default class ErrorBoundary extends Component {
  state = { err: null };
  static getDerivedStateFromError(err) { return { err }; }
  componentDidCatch(err, info) { console.error("Page error:", err, info?.componentStack); } // in production, send this to a logging service
  render() { return this.state.err ? <Fallback /> : this.props.children; }
}
