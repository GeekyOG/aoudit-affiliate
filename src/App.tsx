import { ReactNode, useEffect, useState } from "react";
import { createBrowserRouter, Navigate, RouterProvider } from "react-router-dom";
import { BarChart3, Building2, CreditCard, FileText, LayoutDashboard, MessageCircle, Settings as SettingsIcon, Users, Wallet } from "lucide-react";
import { api } from "./lib/api";
import AffiliateSupportChat from "./components/AffiliateSupportChat";
import Chats from "./pages/admin/Chats";
import { useAuth } from "./lib/auth";
import Shell from "./components/Shell";
import { Loading } from "./components/ui";
import Login from "./pages/affiliate/Login";
import Signup from "./pages/affiliate/Signup";
import Dashboard from "./pages/affiliate/Dashboard";
import Referrals from "./pages/affiliate/Referrals";
import Earnings from "./pages/affiliate/Earnings";
import Settings from "./pages/affiliate/Settings";
import AdminLogin from "./pages/admin/Login";
import Overview from "./pages/admin/Overview";
import Affiliates from "./pages/admin/Affiliates";
import AffiliateDetail from "./pages/admin/AffiliateDetail";
import Payments from "./pages/admin/Payments";
import Businesses from "./pages/admin/Businesses";
import BusinessDetail from "./pages/admin/BusinessDetail";
import { ForgotPassword, ResetPassword } from "./pages/PasswordReset";
import PartnerDashboard from "./pages/partner/Dashboard";
import PartnerCustomers from "./pages/partner/Customers";
import Statements from "./pages/partner/Statements";

// Growth partners share the portal with affiliates but earn on their own
// terms, so a few pages differ by kind.
function ByKind({ affiliate, partner }: { affiliate: ReactNode; partner: ReactNode }) {
  const { affiliate: me } = useAuth();
  return <>{me?.kind === "partner" ? partner : affiliate}</>;
}

function PartnerOnly({ children }: { children: ReactNode }) {
  const { affiliate } = useAuth();
  return affiliate?.kind === "partner" ? <>{children}</> : <Navigate to="/" replace />;
}

function AffiliateArea() {
  const { affiliate, ready, signOut } = useAuth();
  if (!ready) return <Loading />;
  if (!affiliate) return <Navigate to="/login" replace />;
  const partner = affiliate.kind === "partner";
  return (
    <>
    <Shell
      badge={partner ? "Growth partner" : "Affiliate partner"}
      who={`${affiliate.first_name} ${affiliate.last_name}`}
      onSignOut={() => signOut("affiliate")}
      nav={[
        { to: "/", label: "Dashboard", icon: <LayoutDashboard size={15} />, end: true },
        { to: "/referrals", label: partner ? "Customers" : "Referrals", icon: <Users size={15} /> },
        { to: "/earnings", label: "Earnings", icon: <Wallet size={15} /> },
        ...(partner ? [{ to: "/statements", label: "Statements", icon: <FileText size={15} /> }] : []),
        { to: "/settings", label: "Settings", icon: <SettingsIcon size={15} /> },
      ]}
    />
    <AffiliateSupportChat />
    </>
  );
}

// Chats waiting on a reply, for the admin nav badge and the tab title.
// Polled every 20s while the tab is visible.
function useUnreadChats(enabled: boolean) {
  const [unread, setUnread] = useState(0);
  useEffect(() => {
    if (!enabled) return undefined;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    const tick = async () => {
      if (document.visibilityState === "visible") {
        try {
          const data = await api<{ unreadConversations: number }>("admin", "/platform-admin/chats/unread");
          if (!stopped) setUnread(data.unreadConversations);
        } catch {
          // Retried on the next tick.
        }
      }
      if (!stopped) timer = setTimeout(tick, 20000);
    };
    tick();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [enabled]);
  useEffect(() => {
    const base = document.title.replace(/^\(\d+\+?\) /, "");
    document.title = unread ? `(${unread}) ${base}` : base;
  }, [unread]);
  return unread;
}

function AdminArea() {
  const { admin, ready, signOut } = useAuth();
  const unreadChats = useUnreadChats(!!admin);
  if (!ready) return <Loading />;
  if (!admin) return <Navigate to="/admin/login" replace />;
  return (
    <Shell
      badge="Platform admin"
      who={admin.email}
      onSignOut={() => signOut("admin")}
      nav={[
        { to: "/admin", label: "Overview", icon: <BarChart3 size={15} />, end: true },
        { to: "/admin/businesses", label: "Businesses", icon: <Building2 size={15} /> },
        { to: "/admin/affiliates", label: "Affiliates & partners", icon: <Users size={15} /> },
        { to: "/admin/payments", label: "Payments", icon: <CreditCard size={15} /> },
        { to: "/admin/chats", label: "Support chat", icon: <MessageCircle size={15} />, badge: unreadChats },
      ]}
    />
  );
}

// Signed-in visitors skip the sign-in pages.
function Guest({ role, children }: { role: "affiliate" | "admin"; children: ReactNode }) {
  const { affiliate, admin, ready } = useAuth();
  if (!ready) return <Loading />;
  if (role === "affiliate" && affiliate) return <Navigate to="/" replace />;
  if (role === "admin" && admin) return <Navigate to="/admin" replace />;
  return <>{children}</>;
}

const router = createBrowserRouter([
  { path: "/login", element: <Guest role="affiliate"><Login /></Guest> },
  { path: "/signup", element: <Guest role="affiliate"><Signup /></Guest> },
  { path: "/admin/login", element: <Guest role="admin"><AdminLogin /></Guest> },
  // Reset pages stay open to signed-in people too: the link may be opened
  // in a browser that's still signed in.
  { path: "/forgot-password", element: <ForgotPassword who="affiliate" /> },
  { path: "/reset-password", element: <ResetPassword who="affiliate" /> },
  { path: "/admin/forgot-password", element: <ForgotPassword who="admin" /> },
  { path: "/admin/reset-password", element: <ResetPassword who="admin" /> },
  {
    path: "/",
    element: <AffiliateArea />,
    children: [
      { index: true, element: <ByKind affiliate={<Dashboard />} partner={<PartnerDashboard />} /> },
      { path: "referrals", element: <ByKind affiliate={<Referrals />} partner={<PartnerCustomers />} /> },
      { path: "statements", element: <PartnerOnly><Statements /></PartnerOnly> },
      { path: "earnings", element: <Earnings /> },
      { path: "settings", element: <Settings /> },
    ],
  },
  {
    path: "/admin",
    element: <AdminArea />,
    children: [
      { index: true, element: <Overview /> },
      { path: "businesses", element: <Businesses /> },
      { path: "businesses/:id", element: <BusinessDetail /> },
      { path: "affiliates", element: <Affiliates /> },
      { path: "affiliates/:id", element: <AffiliateDetail /> },
      { path: "payments", element: <Payments /> },
      { path: "chats", element: <Chats /> },
      { path: "chats/:id", element: <Chats /> },
    ],
  },
  { path: "*", element: <Navigate to="/" replace /> },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
