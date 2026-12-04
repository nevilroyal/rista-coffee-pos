import axios from "axios";

/**
 * Axios instance pointing at the Node.js backend.
 * When running via `vite dev`, Vite's proxy forwards /api -> http://localhost:5001.
 * In production, set VITE_API_BASE in the client .env.
 */
const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE ?? "/api",
  withCredentials: true,
});

/**
 * Attach the JWT stored in localStorage to every outbound request.
 */
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("rista_token");
  if (token) {
    config.headers["Authorization"] = `Bearer ${token}`;
  }
  return config;
});

/**
 * On 401, clear the stale token so the UI reverts to the login screen.
 */
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      localStorage.removeItem("rista_token");
      window.dispatchEvent(new Event("rista:logout"));
    }
    return Promise.reject(err);
  }
);

/** Separate axios instance aimed at the FastAPI AI microservice. */
export const aiApi = axios.create({
  baseURL: import.meta.env.VITE_AI_URL ?? "http://localhost:8000",
});

export default api;
