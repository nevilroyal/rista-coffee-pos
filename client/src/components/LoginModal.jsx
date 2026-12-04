import { useState } from "react";
import { X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import api from "../lib/api";

/**
 * Fullscreen overlay login modal.
 * Renders a Google Sign-In CTA that navigates the page to the backend OAuth flow.
 * On return, AuthContext reads the token from the URL (/auth/callback?token=...).
 */
export default function LoginModal({ onClose }) {
  const { login } = useAuth();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const submitLocalLogin = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      const res = await api.post("/auth/login", { username, password });
      login(res.data.token);
      onClose();
    } catch (err) {
      setError(err?.response?.data?.message || "Sign-in failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-rista-bark/40 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-md rounded-3xl border border-rista-cedar/25 bg-rista-cream p-10 shadow-soft"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-1.5 text-rista-cedar hover:bg-rista-oat"
        >
          <X size={18} />
        </button>

        {/* Logo */}
        <div className="mb-6 flex flex-col items-center gap-2">
          <img
            src="/images/logo-main.jpg"
            alt="Rista"
            className="h-16 w-16 rounded-full border-2 border-rista-cedar/30 object-cover"
            onError={(e) => (e.currentTarget.style.display = "none")}
          />
          <h2 className="font-display text-3xl text-rista-bark">Welcome back</h2>
          <p className="text-center text-sm text-rista-espresso/70">
            Sign in to access the Rista Coffee platform
          </p>
        </div>

        <form onSubmit={submitLocalLogin} className="space-y-3">
          <input
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Username"
            autoComplete="username"
            className="w-full rounded-xl border border-rista-cedar/30 bg-white px-3 py-2.5 text-sm text-rista-bark outline-none focus:border-rista-bark"
            required
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password"
            autoComplete="current-password"
            className="w-full rounded-xl border border-rista-cedar/30 bg-white px-3 py-2.5 text-sm text-rista-bark outline-none focus:border-rista-bark"
            required
          />
          {error && <p className="text-xs font-medium text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-2xl bg-rista-bark py-2.5 text-sm font-semibold text-white transition hover:bg-rista-espresso disabled:opacity-60"
          >
            {submitting ? "Signing in..." : "Sign in"}
          </button>
        </form>

        <div className="my-4 h-px bg-rista-cedar/20" />

        {/* Google button */}
        <a
          href="/api/auth/google"
          className="flex w-full items-center justify-center gap-3 rounded-2xl border border-rista-cedar/30 bg-white py-3 text-sm font-semibold text-rista-bark shadow-sm transition hover:bg-rista-oat"
        >
          {/* Google logo SVG */}
          <svg viewBox="0 0 24 24" width="18" height="18">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
            />
          </svg>
          Continue with Google
        </a>

        <p className="mt-5 text-center text-xs text-rista-sage">
          Demo credentials:
          <br />
          Admin / Admin123  |  Staff / Staff123
        </p>
      </div>
    </div>
  );
}
