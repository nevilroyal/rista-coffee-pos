import { createContext, useContext, useEffect, useState } from "react";
import api from "../lib/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken]   = useState(() => localStorage.getItem("rista_token"));
  const [user,  setUser]    = useState(null);
  const [loading, setLoading] = useState(true);

  // Rehydrate user info whenever the token changes
  useEffect(() => {
    if (!token) { setLoading(false); return; }
    api.get("/auth/me")
      .then((r) => setUser(r.data.user))
      .catch(() => { localStorage.removeItem("rista_token"); setToken(null); })
      .finally(() => setLoading(false));
  }, [token]);

  // Global 401 listener (from api.js interceptor)
  useEffect(() => {
    const handler = () => { setToken(null); setUser(null); };
    window.addEventListener("rista:logout", handler);
    return () => window.removeEventListener("rista:logout", handler);
  }, []);

  // Called after Google OAuth redirect returns the token in the URL
  const login = (jwt) => {
    localStorage.setItem("rista_token", jwt);
    setToken(jwt);
  };

  const logout = () => {
    localStorage.removeItem("rista_token");
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ token, user, loading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
