import { useState } from "react";
import { useNavigate, Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import api from "../lib/api";

const LOGIN_HERO = "https://plus.unsplash.com/premium_photo-1674327105076-36c4419864cf?w=600&auto=format&fit=crop&q=60&ixlib=rb-4.1.0&ixid=M3wxMjA3fDB8MHxzZWFyY2h8Mjl8fGNvZmZlZXxlbnwwfHwwfHx8MA%3D%3D";

export default function LoginPage() {
  const navigate = useNavigate();
  const { user, login } = useAuth();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState("admin");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  if (user?.role === "admin") return <Navigate to="/admin" replace />;
  if (user?.role === "staff") return <Navigate to="/staff" replace />;

  const doLogin = async (u, p) => {
    setError("");
    setSubmitting(true);
    try {
      const res = await api.post("/auth/login", { username: u, password: p });
      login(res.data.token);
      const role = res?.data?.user?.role;
      if (role === "admin") navigate("/admin", { replace: true });
      else navigate("/staff", { replace: true });
    } catch (err) {
      setError(err?.response?.data?.message || "Invalid username or password.");
    } finally {
      setSubmitting(false);
    }
  };

  const onSubmit = async (e) => {
    e.preventDefault();
    await doLogin(username, password);
  };

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError("");
    setUsername(nextMode === "admin" ? "Admin" : "Staff");
    setPassword("");
  };

  return (
    <section className="mx-auto grid min-h-[calc(100vh-88px)] w-full max-w-6xl grid-cols-1 gap-6 px-5 py-10 md:grid-cols-2 md:px-10">
      <div className="overflow-hidden rounded-3xl border border-rista-cedar/20 shadow-soft">
        <img src={LOGIN_HERO} alt="Coffee" className="h-full min-h-[320px] w-full object-cover" />
      </div>

      <div className="rounded-3xl border border-rista-cedar/20 bg-rista-cream p-8 shadow-soft">
        <p className="mb-2 text-xs font-semibold uppercase tracking-widest text-rista-sage">Rista Login</p>
        <h1 className="font-display text-4xl text-rista-bark">Sign in</h1>
        <p className="mt-2 text-sm text-rista-espresso/75">Select role, enter credentials, then sign in.</p>

        <div className="mt-6 grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => switchMode("admin")}
            className={`rounded-xl px-3 py-2 text-sm font-semibold transition ${
              mode === "admin"
                ? "bg-rista-bark text-white"
                : "border border-rista-cedar/30 bg-white text-rista-bark hover:bg-rista-oat"
            }`}
          >
            Sign in as Admin
          </button>
          <button
            type="button"
            onClick={() => switchMode("staff")}
            className={`rounded-xl px-3 py-2 text-sm font-semibold transition ${
              mode === "staff"
                ? "bg-rista-bark text-white"
                : "border border-rista-cedar/30 bg-white text-rista-bark hover:bg-rista-oat"
            }`}
          >
            Sign in as Staff
          </button>
        </div>

        <form onSubmit={onSubmit} className="mt-5 space-y-3">
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Username"
            autoComplete="username"
            required
            className="w-full rounded-xl border border-rista-cedar/30 bg-white px-3 py-2.5 text-sm text-rista-bark outline-none focus:border-rista-bark"
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            autoComplete="current-password"
            required
            className="w-full rounded-xl border border-rista-cedar/30 bg-white px-3 py-2.5 text-sm text-rista-bark outline-none focus:border-rista-bark"
          />
          {error && <p className="text-xs font-medium text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-2xl bg-rista-bark py-2.5 text-sm font-semibold text-white transition hover:bg-rista-espresso disabled:opacity-60"
          >
            {submitting ? "Signing in..." : `Sign in as ${mode === "admin" ? "Admin" : "Staff"}`}
          </button>
        </form>

        {mode === "admin" && (
          <a
            href="/api/auth/google"
            className="mt-4 flex w-full items-center justify-center rounded-2xl border border-rista-cedar/30 bg-white py-2.5 text-sm font-semibold text-rista-bark hover:bg-rista-oat"
          >
            Continue with Google
          </a>
        )}
      </div>
    </section>
  );
}
