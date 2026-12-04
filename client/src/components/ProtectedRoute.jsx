import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

/**
 * Wraps a route so only authenticated users with an allowed role may enter.
 * @param {string[]} roles  - If provided, user.role must be in this list.
 * @param {string}   redirect - Where to send unauthenticated users.
 */
export default function ProtectedRoute({ children, roles = [], redirect = "/" }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ristaMesh">
        <span className="font-display text-2xl text-rista-bark animate-pulse">
          Loading…
        </span>
      </div>
    );
  }

  if (!user) return <Navigate to={redirect} replace />;
  if (roles.length > 0 && !roles.includes(user.role)) {
    return <Navigate to={user.role === "admin" ? "/admin" : "/staff"} replace />;
  }

  return children;
}
