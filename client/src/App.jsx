import { useEffect, useState } from "react";
import { Routes, Route, useNavigate, useSearchParams, Navigate, useLocation } from "react-router-dom";
import { useAuth }      from "./context/AuthContext";
import api              from "./lib/api";
import Navbar           from "./components/Navbar";
import ProtectedRoute   from "./components/ProtectedRoute";
import LandingPage      from "./pages/LandingPage";
import StaffPage        from "./pages/StaffPage";
import AdminPage        from "./pages/AdminPage";
import LoginPage        from "./pages/LoginPage";

/** Reads ?token= from the Google OAuth redirect and stores it via AuthContext. */
function AuthCallback() {
  const [params]  = useSearchParams();
  const { login } = useAuth();
  const navigate  = useNavigate();

  useEffect(() => {
    const token = params.get("token");
    if (token) login(token);
    navigate("/", { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return null;
}

function AuthFailed() {
  return (
    <section className="mx-auto flex min-h-[calc(100vh-88px)] w-full max-w-3xl items-center px-5 py-12 md:px-10">
      <div className="w-full rounded-3xl border border-rista-cedar/20 bg-rista-cream p-8 text-center shadow-soft md:p-10">
        <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-rista-sage">Google Sign-in Failed</p>
        <h1 className="font-display text-3xl text-rista-bark md:text-4xl">Access Restricted</h1>
        <p className="mx-auto mt-3 max-w-xl text-sm text-rista-espresso/80">
          Google login is restricted to admin account only.
        </p>
        <p className="mx-auto mt-1 max-w-xl text-xs text-rista-sage">
          Please use local staff credentials, or sign in with the authorized admin Google account.
        </p>
        <a
          href="/login"
          className="mt-6 inline-flex items-center justify-center rounded-2xl bg-rista-bark px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-rista-espresso"
        >
          Back to Sign in
        </a>
      </div>
    </section>
  );
}

export default function App() {
  const location = useLocation();
  const isPublicShell = location.pathname === "/" || location.pathname === "/login" || location.pathname === "/auth/failed";
  const [apiHealthy, setApiHealthy] = useState(true);

  useEffect(() => {
    let cancelled = false;

    const pingApi = async () => {
      try {
        await api.get("/menu", { timeout: 4000 });
        if (!cancelled) setApiHealthy(true);
      } catch {
        if (!cancelled) setApiHealthy(false);
      }
    };

    pingApi();
    const timer = setInterval(pingApi, 15000);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  return (
    <div className="min-h-screen bg-ristaMesh font-body">
      {isPublicShell && <Navbar />}
      {!apiHealthy && (
        <div className="border-y border-amber-300 bg-amber-50 px-4 py-2 text-center text-xs font-semibold text-amber-800">
          Backend connection unavailable. Start the server on port 5001 to restore live data.
        </div>
      )}
      <main className="animate-fadeLift">
        <Routes>
          {/* Public */}
          <Route path="/"              element={<LandingPage />} />
          <Route path="/login"         element={<LoginPage />} />
          <Route path="/auth/callback" element={<AuthCallback />} />
          <Route path="/auth/failed"   element={<AuthFailed />} />

          {/* Staff — staff or admin role */}
          <Route
            path="/staff"
            element={
              <ProtectedRoute roles={["staff", "admin"]} redirect="/">
                <StaffPage />
              </ProtectedRoute>
            }
          />

          {/* Admin — admin only */}
          <Route
            path="/admin"
            element={
              <ProtectedRoute roles={["admin"]} redirect="/">
                <AdminPage />
              </ProtectedRoute>
            }
          />

          {/* Catch-all */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </main>
    </div>
  );
}
