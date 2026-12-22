import { Routes, Route, Navigate, Link, useLocation, useNavigate } from "react-router-dom";
import Navbar from "./components/Navbar";
import AuthStage from "./components/AuthStage";
import ErrorBoundary from "./components/ErrorBoundary";
import siteBg from "./assets/site-bg.jpg?inline";
import { useAuth } from "./context/AuthContext";
import { useLang } from "./context/LangContext";
import Home from "./pages/Home";
import Explore from "./pages/Explore";
import ServiceDetails from "./pages/ServiceDetails";
import Brief from "./pages/Brief";
import Orders from "./pages/Orders";
import OrderDetail from "./pages/OrderDetail";
import Pay from "./pages/Pay";
import PaymentResult from "./pages/PaymentResult";
import Match from "./pages/Match";
import Timeline from "./pages/Timeline";
import { JobBoard, PostJob, MyProposals } from "./pages/Jobs";
import JobDetail from "./pages/JobDetail";
import EditService from "./pages/EditService";
import Advisor from "./pages/Advisor";
import Profile from "./pages/Profile";
import Apply from "./pages/Apply";
import { TicketList, TicketNew, TicketView } from "./pages/Tickets";
import { Clients, Earnings } from "./pages/Talent";
import Wallet from "./pages/Wallet";
import Loader from "./components/Loader";
import Footer from "./components/Footer";
import { Dashboard, AdminOrders, AdminTalents, AdminUsers, AdminCategories } from "./pages/Admin";
import { Login, Register, Verify, Forgot } from "./pages/Auth";
import { Terms, Privacy } from "./pages/Legal";

// Protected: logged-in users only, optionally limited to some roles. This is for the user experience only; the backend enforces the real rules.
function Protected({ children, roles }) {
  const { user, loading } = useAuth(), loc = useLocation(), { t } = useLang();
  if (loading) return <p className="mute">{t("loading")}</p>;
  if (!user) return <Navigate to="/login" replace state={{ from: loc.pathname, need: true }} />;
  return !roles || roles.includes(user.role) ? children : <Navigate to="/" replace />;
}
// Guest: login and register pages are not shown to logged-in users
function Guest({ children }) { const { user } = useAuth(); return user ? <Navigate to={user.role === "admin" ? "/admin" : "/explore"} replace /> : children; }
// A visible way back (the browser arrow is not needed): the previous page, or the Explore page when there is none
function BackBar() {
  const { t, ar } = useLang(), nav = useNavigate();
  const go = () => (window.history.state && window.history.state.idx > 0 ? nav(-1) : nav("/explore"));
  return (
    <div className="backbar">
      <button type="button" className="backbtn" onClick={go} aria-label={t("goBack")}>
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={ar ? { transform: "scaleX(-1)" } : undefined}><path d="M15 18l-6-6 6-6" /></svg>
        <span>{t("goBack")}</span>
      </button>
    </div>
  );
}

function NotFound() { const { t } = useLang(); return <div className="frm"><h1>{t("notFound")}</h1><Link className="btn" to="/">{t("back")}</Link></div>; }
const P = (el, roles) => <Protected roles={roles}>{el}</Protected>;

export default function App() {
  // Auth pages use the full width (animated stage); other pages use the normal centered container
  const { lang } = useLang(), { pathname } = useLocation(), isAuth = ["/login", "/register", "/verify", "/forgot"].includes(pathname);
  const wide = isAuth || pathname === "/";
  const showFooter = ["/", "/explore"].includes(pathname);
  return (
    <>
      {/* Site-wide background painting with a theme-aware overlay (see .site-bg in styles.css) */}
      <div className="site-bg" style={{ "--site-img": `url(${siteBg})` }} aria-hidden="true" />
      {!isAuth && <Navbar />}
      <Loader />
      <main className={wide ? "wrap-full" : "wrap"}>
        {!isAuth && pathname !== "/" && <BackBar />}
        <ErrorBoundary key={pathname + lang}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/explore" element={<Explore />} />
          <Route path="/service/:id" element={<ServiceDetails />} />
          <Route path="/jobs" element={<JobBoard />} />
          <Route path="/jobs/new" element={P(<PostJob />, ["client"])} />
          <Route path="/jobs/:id" element={<JobDetail />} />
          <Route path="/jobs/:id/edit" element={P(<PostJob />, ["client", "admin"])} />
          <Route path="/proposals" element={P(<MyProposals />, ["talent"])} />
          <Route path="/talent/services/:id/edit" element={P(<EditService />, ["talent", "admin"])} />
          <Route path="/timeline" element={<Timeline />} />
          <Route path="/match" element={<Match />} />
          <Route path="/gallery" element={<Navigate to="/explore?view=videos" replace />} />
          <Route path="/advisor" element={<Advisor />} />
          <Route path="/reels" element={<Navigate to="/explore?view=videos" replace />} />
          <Route path="/clashes" element={<Navigate to="/" replace />} />
          <Route path="/login" element={<Guest><AuthStage><Login /></AuthStage></Guest>} />
          <Route path="/register" element={<Guest><AuthStage><Register /></AuthStage></Guest>} />
          <Route path="/verify" element={<AuthStage><Verify /></AuthStage>} />
          <Route path="/forgot" element={<Guest><AuthStage><Forgot /></AuthStage></Guest>} />
          <Route path="/terms" element={<Terms />} />
          <Route path="/privacy" element={<Privacy />} />
          <Route path="/order/new/:id" element={P(<Brief />, ["client"])} />
          <Route path="/orders" element={P(<Orders />, ["client"])} />
          <Route path="/orders/:id" element={P(<OrderDetail />, ["client", "talent"])} />
          <Route path="/payment/result" element={P(<PaymentResult />)} />
          <Route path="/pay/:id" element={P(<Pay />, ["client"])} />
          <Route path="/profile" element={P(<Profile />)} />
          <Route path="/u/:email" element={<Profile />} />
          <Route path="/tickets" element={P(<TicketList />)} />
          <Route path="/tickets/new" element={P(<TicketNew />, ["client", "talent"])} />
          <Route path="/tickets/:id" element={P(<TicketView />)} />
          <Route path="/apply" element={P(<Apply />, ["talent"])} />
          <Route path="/talent/services" element={<Navigate to="/profile" replace />} />
          <Route path="/talent/services/new" element={<Navigate to="/profile" replace />} />
          <Route path="/talent/clients" element={P(<Clients />, ["talent"])} />
          <Route path="/earnings" element={P(<Earnings />, ["talent"])} />
          <Route path="/wallet" element={P(<Wallet />, ["client", "talent"])} />
          <Route path="/admin" element={P(<Dashboard />, ["admin"])} />
          <Route path="/admin/orders" element={P(<AdminOrders />, ["admin"])} />
          <Route path="/admin/talents" element={P(<AdminTalents />, ["admin"])} />
          <Route path="/admin/users" element={P(<AdminUsers />, ["admin"])} />
          <Route path="/admin/categories" element={P(<AdminCategories />, ["admin"])} />
          <Route path="*" element={<NotFound />} />
        </Routes>
        </ErrorBoundary>
      </main>
      {showFooter && <Footer />}
    </>
  );
}