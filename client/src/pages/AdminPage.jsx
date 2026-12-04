import { useState, useEffect, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  LayoutDashboard, BrainCircuit, Users, Package, ScrollText,
  TrendingUp, TrendingDown, AlertTriangle, ChevronRight, UserX, Download
} from "lucide-react";
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, Tooltip, ResponsiveContainer, Legend, LineChart, Line, CartesianGrid
} from "recharts";
import api from "../lib/api";
import { aiApi } from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useSocket } from "../context/SocketContext";

// ─── Brand colours ─────────────────────────────────────────────────────────
const CHART_COLORS = ["#5A3F31","#73826F","#7A5A45","#556B4F","#3E2C24","#E8DCCB"];
const REVENUE_RANGES = ["1D", "1W", "1M", "3M", "6M", "1Y", "MAX"];

// ─── Metric card ────────────────────────────────────────────────────────────
function MetricCard({ label, value, sub, trend }) {
  const up = trend >= 0;
  return (
    <div className="flex flex-col justify-between rounded-2xl border border-rista-cedar/20 bg-rista-cream p-4 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-widest text-rista-sage">{label}</p>
      <p className="mt-1 font-display text-3xl text-rista-bark">{value}</p>
      {sub != null && (
        <div className={`mt-1 flex items-center gap-1 text-xs font-semibold ${up ? "text-rista-moss" : "text-red-500"}`}>
          {up ? <TrendingUp size={12} /> : <TrendingDown size={12} />}
          {sub}
        </div>
      )}
    </div>
  );
}

// ─────────────────────── TAB: DASHBOARD ────────────────────────────────────
function DashboardTab({ transactions, analytics, activeShiftCount, revenueRange, onRevenueRangeChange }) {
  const formatRevenueTick = (dayValue) => {
    const date = new Date(dayValue);
    if (Number.isNaN(date.getTime())) return String(dayValue);

    if (revenueRange === "1D" || revenueRange === "1W") {
      return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
    }
    if (revenueRange === "MAX" || revenueRange === "1Y") {
      return date.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
    }
    return date.toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
  };

  const dailyData = (analytics?.revenueByDay ?? []).map((r) => ({
    date: formatRevenueTick(r.day),
    revenue: Number(r.revenue ?? 0),
  }));

  const zoneData = (analytics?.revenueByZone ?? []).map((z) => ({
    name: z.name,
    value: Number(z.value ?? 0),
  }));

  const topItems = (analytics?.topItems ?? []).map((i) => ({
    name: i.name,
    qty: Number(i.qty ?? 0),
  }));
  const topCategories = (analytics?.topCategories ?? []).map((c) => ({
    rank: Number(c.rank ?? 0),
    category: c.category,
    qty: Number(c.qty ?? 0),
    revenue: Number(c.revenue ?? 0),
  }));
  const maxCategoryQty = Math.max(1, ...topCategories.map((c) => c.qty));

  const totalRevenue = Number(analytics?.kpis?.total_revenue ?? 0);
  const avgOrder = Number(analytics?.kpis?.avg_order ?? 0);
  const txCount = Number(analytics?.kpis?.total_transactions ?? transactions.length);

  return (
    <div className="space-y-6">
      {/* KPI strip */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <MetricCard label="Total Revenue" value={`₹${(totalRevenue / 1000).toFixed(1)}k`} sub="+12% vs last week" trend={1} />
        <MetricCard label="Transactions"   value={txCount} sub="Live from database" trend={1} />
        <MetricCard label="Avg. Order"     value={`₹${avgOrder.toFixed(0)}`} sub="Live from database" trend={1} />
        <MetricCard label="Active Shifts"  value={activeShiftCount} sub="Live from shifts table" trend={1} />
      </div>

      {/* Charts row 1 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {/* Revenue line chart */}
        <div className="col-span-2 rounded-2xl border border-rista-cedar/20 bg-rista-cream p-4 shadow-sm">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold text-rista-bark">Revenue (₹)</p>
            <div className="flex flex-wrap gap-1.5">
              {REVENUE_RANGES.map((range) => {
                const active = revenueRange === range;
                return (
                  <button
                    key={range}
                    type="button"
                    onClick={() => onRevenueRangeChange(range)}
                    className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${active ? "border-rista-bark bg-rista-bark text-white" : "border-rista-cedar/30 bg-white text-rista-cedar hover:bg-rista-oat"}`}
                  >
                    {range}
                  </button>
                );
              })}
            </div>
          </div>
          {dailyData.length > 0 ? (
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={dailyData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E8DCCB" />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} tickLine={false} />
                <YAxis tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                <Line type="monotone" dataKey="revenue" stroke="#5A3F31" strokeWidth={2.5} dot={false} name="Revenue" />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-sm text-rista-sage">No transaction data yet.</p>
          )}
        </div>

        {/* Zone donut */}
        <div className="rounded-2xl border border-rista-cedar/20 bg-rista-cream p-4 shadow-sm">
          <p className="mb-3 text-sm font-semibold text-rista-bark">Revenue by Zone</p>
          {zoneData.length > 0 ? (
            <ResponsiveContainer width="100%" height={200}>
              <PieChart>
                <Pie data={zoneData} cx="50%" cy="50%" innerRadius={55} outerRadius={80} dataKey="value">
                  {zoneData.map((_, i) => (
                    <Cell key={i} fill={CHART_COLORS[i % CHART_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                <Legend iconSize={10} wrapperStyle={{ fontSize: 11 }} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-sm text-rista-sage">No data yet.</p>
          )}
        </div>
      </div>

      {/* Charts row 2 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Top items bar */}
        <div className="rounded-2xl border border-rista-cedar/20 bg-rista-cream p-4 shadow-sm">
          <p className="mb-3 text-sm font-semibold text-rista-bark">Top Selling Items</p>
          {topItems.length > 0 ? (
            <ResponsiveContainer width="100%" height={180}>
              <BarChart data={topItems} layout="vertical">
                <XAxis type="number" tick={{ fontSize: 10 }} tickLine={false} />
                <YAxis type="category" dataKey="name" tick={{ fontSize: 10 }} width={90} />
                <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                <Bar dataKey="qty" fill="#7A5A45" radius={[0, 6, 6, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-sm text-rista-sage">No items data.</p>
          )}
        </div>

        {/* Top categories ranking */}
        <div className="rounded-2xl border border-rista-cedar/20 bg-rista-cream p-4 shadow-sm">
          <p className="mb-3 text-sm font-semibold text-rista-bark">Top Categories (Live Ranking)</p>
          {topCategories.length > 0 ? (
            <div className="space-y-3">
              {topCategories.map((cat) => (
                <div key={cat.category} className="rounded-xl border border-rista-cedar/15 bg-white p-3">
                  <div className="mb-1.5 flex items-center justify-between">
                    <p className="text-sm font-semibold text-rista-bark">#{cat.rank} {cat.category}</p>
                    <p className="text-xs font-semibold text-rista-sage">Qty {cat.qty} · ₹{cat.revenue.toFixed(0)}</p>
                  </div>
                  <div className="h-2 rounded-full bg-rista-oat">
                    <div
                      className="h-full rounded-full bg-rista-bark"
                      style={{ width: `${Math.max(8, Math.round((cat.qty / maxCategoryQty) * 100))}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-rista-sage">No category sales data yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}

// ─────────────────────── TAB: AI PREDICTION ────────────────────────────────
function AiTab() {
  const [forecast, setForecast] = useState(null);
  const [forecastLoading, setForecastLoading] = useState(true);
  const [error, setError] = useState("");

  const formatMonth = (value) => {
    try {
      return new Date(value).toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
    } catch {
      return value;
    }
  };

  const loadForecast = useCallback(async () => {
    setForecastLoading(true);
    setError("");
    try {
      const res = await aiApi.get("/api/forecast-6m");
      setForecast(res.data);
    } catch {
      setError("Unable to generate 6-month forecast from trained model and source data.");
      setForecast(null);
    } finally {
      setForecastLoading(false);
    }
  }, []);

  useEffect(() => {
    loadForecast();
  }, [loadForecast]);

  const points = forecast?.points ?? [];
  const monthly = forecast?.monthly ?? [];

  const trendData = points.map((row) => ({
    date: formatMonth(row.date),
    actual: row.actual == null ? null : Number(row.actual),
    predicted: row.predicted == null ? null : Number(row.predicted),
  }));

  const histActual = points.filter((p) => p.actual != null);
  const lastActual = histActual.length ? Number(histActual[histActual.length - 1].actual ?? 0) : 0;
  const firstForecast = monthly.length ? Number(monthly[0].predicted ?? 0) : 0;
  const sixMonthTotal = monthly.reduce((sum, row) => sum + Number(row.predicted ?? 0), 0);

  return (
    <div className="space-y-5">
      <div className="rounded-2xl border border-rista-cedar/20 bg-rista-cream p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <div>
            <p className="font-display text-xl text-rista-bark">6-Month Forecast</p>
            <p className="text-xs text-rista-sage">Generated from source CSV data using trained pipeline joblib model.</p>
          </div>
          <button
            type="button"
            onClick={loadForecast}
            disabled={forecastLoading}
            className="rounded-xl border border-rista-cedar/30 bg-white px-3 py-1.5 text-xs font-semibold text-rista-bark hover:bg-rista-oat disabled:opacity-60"
          >
            {forecastLoading ? "Refreshing..." : "Refresh"}
          </button>
        </div>

        {error && <p className="mb-3 text-sm font-semibold text-red-500">{error}</p>}

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-xl bg-rista-oat/70 p-3 text-center">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-rista-sage">History Points</p>
            <p className="font-display text-2xl text-rista-bark">{histActual.length}</p>
          </div>
          <div className="rounded-xl bg-rista-oat/70 p-3 text-center">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-rista-sage">Last Actual Month</p>
            <p className="font-display text-2xl text-rista-bark">₹{lastActual.toFixed(0)}</p>
          </div>
          <div className="rounded-xl bg-rista-oat/70 p-3 text-center">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-rista-sage">Next Month Forecast</p>
            <p className="font-display text-2xl text-rista-bark">₹{firstForecast.toFixed(0)}</p>
          </div>
          <div className="rounded-xl bg-rista-oat/70 p-3 text-center">
            <p className="text-[10px] font-semibold uppercase tracking-wide text-rista-sage">Forecast (6M Total)</p>
            <p className="font-display text-2xl text-rista-bark">₹{sixMonthTotal.toFixed(0)}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-rista-cedar/20 bg-rista-cream p-5 shadow-sm">
          <p className="mb-3 text-sm font-semibold text-rista-bark">Revenue Trend + 6-Month Projection</p>
          {forecastLoading ? (
            <p className="text-sm text-rista-sage">Generating forecast from trained model...</p>
          ) : trendData.length ? (
            <ResponsiveContainer width="100%" height={260}>
              <LineChart data={trendData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E8DCCB" />
                <XAxis dataKey="date" tick={{ fontSize: 10 }} tickLine={false} />
                <YAxis tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} />
                <Legend wrapperStyle={{ fontSize: 11 }} />
                <Line type="monotone" dataKey="actual" stroke="#5A3F31" strokeWidth={2.5} dot={false} name="Actual Revenue" />
                <Line type="monotone" dataKey="predicted" stroke="#73826F" strokeWidth={2.5} strokeDasharray="6 3" dot={false} name="Predicted Revenue" />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-sm text-rista-sage">Not enough transaction history to build a forecast yet.</p>
          )}
        </div>

        <div className="rounded-2xl border border-rista-cedar/20 bg-rista-cream p-5 shadow-sm">
          <p className="mb-3 text-sm font-semibold text-rista-bark">Next 6 Months Forecast</p>
          {forecastLoading ? (
            <p className="text-sm text-rista-sage">Calculating monthly projection...</p>
          ) : monthly.length ? (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={monthly.map((row) => ({ month: formatMonth(row.month), predicted: Number(row.predicted ?? 0) }))}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E8DCCB" />
                <XAxis dataKey="month" tick={{ fontSize: 10 }} tickLine={false} />
                <YAxis tick={{ fontSize: 10 }} tickLine={false} axisLine={false} />
                <Tooltip contentStyle={{ borderRadius: 12, fontSize: 12 }} formatter={(value) => `₹${Number(value).toFixed(2)}`} />
                <Bar dataKey="predicted" fill="#73826F" radius={[8, 8, 0, 0]} name="Predicted Revenue" />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-sm text-rista-sage">No forecast generated yet.</p>
          )}
        </div>
      </div>

      {!forecastLoading && !!monthly.length && (
        <div className="grid grid-cols-2 gap-3 rounded-2xl border border-rista-cedar/20 bg-rista-oat p-4 text-xs text-rista-cedar shadow-sm md:grid-cols-5">
          <div className="rounded-lg bg-white/70 p-2 text-center">
            <p className="text-[10px] uppercase tracking-wide">Accuracy</p>
            <p className="font-display text-xl text-rista-bark">{Number(forecast?.evaluation?.accuracy ?? 0).toFixed(2)}%</p>
          </div>
          <div className="rounded-lg bg-white/70 p-2 text-center">
            <p className="text-[10px] uppercase tracking-wide">R²</p>
            <p className="font-display text-xl text-rista-bark">{Number(forecast?.evaluation?.r2_score ?? 0).toFixed(3)}</p>
          </div>
          <div className="rounded-lg bg-white/70 p-2 text-center">
            <p className="text-[10px] uppercase tracking-wide">MAE</p>
            <p className="font-display text-xl text-rista-bark">{Number(forecast?.evaluation?.mae ?? 0).toFixed(2)}</p>
          </div>
          <div className="rounded-lg bg-white/70 p-2 text-center">
            <p className="text-[10px] uppercase tracking-wide">RMSE</p>
            <p className="font-display text-xl text-rista-bark">{Number(forecast?.evaluation?.rmse ?? 0).toFixed(2)}</p>
          </div>
          <div className="rounded-lg bg-white/70 p-2 text-center">
            <p className="text-[10px] uppercase tracking-wide">MAPE</p>
            <p className="font-display text-xl text-rista-bark">{Number(forecast?.evaluation?.mape ?? 0).toFixed(2)}%</p>
          </div>
          <div className="col-span-full rounded-lg bg-white/60 p-2 text-center">
            Model: {forecast?.model?.name ?? "random-forest"} · Rows used: {forecast?.model?.history_rows ?? 0} · Forecast horizon: {forecast?.model?.forecast_days ?? 0} days
          </div>
        </div>
      )}
    </div>
  );
}

// ─────────────────────── TAB: STAFF ────────────────────────────────────────
function StaffTab({ refreshSignal }) {
  const [staff, setStaff] = useState([]);
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);

  const loadUsers = useCallback(() => {
    api.get("/auth/users").then((r) => setStaff(r.data.users ?? [])).catch(() => {});
  }, []);

  useEffect(() => {
    loadUsers();
    const timer = setInterval(loadUsers, 5000);
    return () => clearInterval(timer);
  }, [loadUsers]);

  useEffect(() => {
    loadUsers();
  }, [refreshSignal, loadUsers]);

  const addStaff = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.post("/auth/staff", { username, email, password });
      setUsername("");
      setEmail("");
      setPassword("");
      loadUsers();
    } catch {
      // no-op: keep UX simple, errors are returned by API and visible in network tab
    } finally {
      setSaving(false);
    }
  };

  const removeStaff = async (userId) => {
    setSaving(true);
    try {
      await api.delete(`/auth/staff/${userId}`);
      loadUsers();
    } catch {
      // no-op
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <p className="mb-4 font-display text-xl text-rista-bark">Staff Members</p>
      <form onSubmit={addStaff} className="mb-4 grid grid-cols-1 gap-2 rounded-2xl border border-rista-cedar/20 bg-rista-cream p-3 md:grid-cols-4">
        <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Username" required className="rounded-xl border border-rista-cedar/25 bg-white px-3 py-2 text-sm" />
        <input value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" required className="rounded-xl border border-rista-cedar/25 bg-white px-3 py-2 text-sm" />
        <input value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" required className="rounded-xl border border-rista-cedar/25 bg-white px-3 py-2 text-sm" />
        <button disabled={saving} className="rounded-xl bg-rista-bark px-3 py-2 text-sm font-semibold text-white disabled:opacity-60">{saving ? "Adding..." : "Add Staff"}</button>
      </form>
      <div className="overflow-hidden rounded-2xl border border-rista-cedar/20 shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-rista-oat text-xs font-semibold uppercase tracking-wide text-rista-sage">
            <tr>
              {["ID","Name","Username","Email","Role","Auth","Actions"].map((h) => (
                <th key={h} className="px-4 py-3 text-left">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-rista-cedar/10 bg-rista-cream">
            {staff.map((u) => (
              <tr key={u.id} className="hover:bg-rista-oat/50">
                <td className="px-4 py-3 font-mono text-xs text-rista-sage">{u.id}</td>
                <td className="px-4 py-3 font-semibold text-rista-bark">{u.username}</td>
                <td className="px-4 py-3 text-rista-espresso">@{u.username}</td>
                <td className="px-4 py-3 text-rista-sage">{u.email}</td>
                <td className="px-4 py-3">
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${u.role === "admin" ? "bg-rista-bark/15 text-rista-bark" : "bg-rista-moss/15 text-rista-moss"}`}>
                    {u.role}
                  </span>
                </td>
                <td className="px-4 py-3 text-[11px] text-rista-sage">{u.google_id ? "Google" : "Local"}</td>
                <td className="px-4 py-3">
                  {u.role === "staff" ? (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => removeStaff(u.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-60"
                    >
                      <UserX size={12} /> Remove
                    </button>
                  ) : (
                    <span className="text-[11px] text-rista-sage">Protected</span>
                  )}
                </td>
              </tr>
            ))}
            {staff.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-sm text-rista-sage">No staff data.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─────────────────────── TAB: INVENTORY ────────────────────────────────────
function InventoryTab({ refreshSignal }) {
  const [items, setItems] = useState([]);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [draft, setDraft] = useState({
    name: "",
    category: "Coffee",
    unit_price: "",
    inventory_count: "0",
    low_stock_threshold: "5",
    image_url: "",
    status: "active",
  });

  const loadInventory = useCallback(() => {
    api.get("/menu/admin/all")
      .then((r) => setItems(r.data.items ?? []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    loadInventory();
    const timer = setInterval(loadInventory, 7000);
    return () => clearInterval(timer);
  }, [loadInventory]);

  useEffect(() => {
    loadInventory();
  }, [refreshSignal, loadInventory]);

  const lowItems = items.filter((i) => {
    const stock = Number(i.inventory_count ?? 0);
    const threshold = Number(i.low_stock_threshold ?? 5);
    return i.status === "active" && stock <= threshold;
  });

  const resetDraft = () => {
    setDraft({
      name: "",
      category: "Coffee",
      unit_price: "",
      inventory_count: "0",
      low_stock_threshold: "5",
      image_url: "",
      status: "active",
    });
    setEditingId(null);
  };

  const saveItem = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...draft,
        unit_price: Number(draft.unit_price),
        inventory_count: Number(draft.inventory_count),
        low_stock_threshold: Number(draft.low_stock_threshold),
      };

      if (editingId) {
        await api.put(`/menu/${editingId}`, payload);
      } else {
        await api.post("/menu", payload);
      }

      resetDraft();
      loadInventory();
    } catch {
      // no-op
    } finally {
      setSaving(false);
    }
  };

  const editItem = (item) => {
    setEditingId(item.id);
    setDraft({
      name: item.name ?? "",
      category: item.category ?? "Coffee",
      unit_price: String(item.unit_price ?? ""),
      inventory_count: String(item.inventory_count ?? 0),
      low_stock_threshold: String(item.low_stock_threshold ?? 5),
      image_url: item.image_url ?? "",
      status: item.status ?? "active",
    });
  };

  const removeItem = async (id) => {
    setSaving(true);
    try {
      await api.delete(`/menu/${id}`);
      if (editingId === id) resetDraft();
      loadInventory();
    } catch {
      // no-op
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <p className="font-display text-xl text-rista-bark">Inventory Live Stock</p>
          <p className="text-xs text-rista-sage">Real-time stock list with dynamic menu controls.</p>
        </div>
        <p className="text-xs font-semibold text-amber-700">Low availability: {lowItems.length}</p>
      </div>

      <form onSubmit={saveItem} className="grid grid-cols-1 gap-2 rounded-2xl border border-rista-cedar/20 bg-rista-cream p-3 md:grid-cols-7">
        <input value={draft.name} onChange={(e) => setDraft((d) => ({ ...d, name: e.target.value }))} placeholder="Item name" required className="rounded-xl border border-rista-cedar/25 bg-white px-3 py-2 text-sm" />
        <input value={draft.category} onChange={(e) => setDraft((d) => ({ ...d, category: e.target.value }))} placeholder="Category" required className="rounded-xl border border-rista-cedar/25 bg-white px-3 py-2 text-sm" />
        <input type="number" min="0" step="0.01" value={draft.unit_price} onChange={(e) => setDraft((d) => ({ ...d, unit_price: e.target.value }))} placeholder="Price" required className="rounded-xl border border-rista-cedar/25 bg-white px-3 py-2 text-sm" />
        <input type="number" min="0" step="1" value={draft.inventory_count} onChange={(e) => setDraft((d) => ({ ...d, inventory_count: e.target.value }))} placeholder="Stock" required className="rounded-xl border border-rista-cedar/25 bg-white px-3 py-2 text-sm" />
        <input type="number" min="0" step="1" value={draft.low_stock_threshold} onChange={(e) => setDraft((d) => ({ ...d, low_stock_threshold: e.target.value }))} placeholder="Threshold" required className="rounded-xl border border-rista-cedar/25 bg-white px-3 py-2 text-sm" />
        <input value={draft.image_url} onChange={(e) => setDraft((d) => ({ ...d, image_url: e.target.value }))} placeholder="Image URL" className="rounded-xl border border-rista-cedar/25 bg-white px-3 py-2 text-sm" />
        <div className="flex gap-2">
          <button disabled={saving} className="flex-1 rounded-xl bg-rista-bark px-3 py-2 text-sm font-semibold text-white disabled:opacity-60">
            {saving ? "Saving..." : editingId ? "Update Item" : "Add New Item"}
          </button>
          {editingId && (
            <button type="button" onClick={resetDraft} className="rounded-xl border border-rista-cedar/25 bg-white px-3 py-2 text-sm font-semibold text-rista-bark">
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="overflow-hidden rounded-2xl border border-rista-cedar/20 shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-rista-oat text-xs font-semibold uppercase tracking-wide text-rista-sage">
            <tr>
              {["Item","Category","Price","Stock","Threshold","Status","Actions"].map((h) => (
                <th key={h} className="px-4 py-3 text-left">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-rista-cedar/10 bg-rista-cream">
            {items.map((item) => {
              const stock = Number(item.inventory_count ?? 0);
              const threshold = Number(item.low_stock_threshold ?? 5);
              const isLow = stock <= threshold && item.status === "active";
              return (
                <tr key={item.id} className={`${isLow ? "bg-amber-50/50" : "hover:bg-rista-oat/40"}`}>
                  <td className="px-4 py-3 font-semibold text-rista-bark">{item.name}</td>
                  <td className="px-4 py-3 text-rista-cedar">{item.category}</td>
                  <td className="px-4 py-3 font-medium text-rista-espresso">₹{Number(item.unit_price).toFixed(2)}</td>
                  <td className="px-4 py-3">{stock}</td>
                  <td className="px-4 py-3">{item.low_stock_threshold ?? "—"}</td>
                  <td className="px-4 py-3">
                    {item.status === "active" ? (
                      isLow ? (
                        <span className="flex items-center gap-1 text-xs font-semibold text-amber-600">
                          <AlertTriangle size={12} /> Low availability ({stock} remaining)
                        </span>
                      ) : (
                        <span className="text-xs font-semibold text-rista-moss">Active</span>
                      )
                    ) : (
                      <span className="text-xs font-semibold text-rista-sage">Inactive</span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex gap-2">
                      <button type="button" onClick={() => editItem(item)} className="rounded-lg border border-rista-cedar/25 bg-white px-2.5 py-1 text-xs font-semibold text-rista-bark">
                        Edit
                      </button>
                      {item.status === "active" && (
                        <button type="button" onClick={() => removeItem(item.id)} className="rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-semibold text-red-700">
                          Remove
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
            {items.length === 0 && (
              <tr><td colSpan={7} className="px-4 py-8 text-center text-sm text-rista-sage">No inventory data.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─────────────────────── TAB: TRANSACTIONS ─────────────────────────────────
function TransactionsTab({ transactions, shiftHistory }) {
  const [downloadingCsv, setDownloadingCsv] = useState(false);

  const formatPaymentDetails = (tx) => {
    if (tx?.split_details == null || tx.split_details === "") {
      return tx?.payment_method ? String(tx.payment_method) : "—";
    }

    const prettyLabel = (key) => {
      const v = String(key || "").replace(/_/g, " ").trim();
      return v ? v.charAt(0).toUpperCase() + v.slice(1) : "Method";
    };

    let parsed = tx.split_details;
    if (typeof parsed === "string") {
      try {
        parsed = JSON.parse(parsed);
      } catch {
        return parsed;
      }
    }

    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      const parts = Object.entries(parsed)
        .filter(([, value]) => Number(value) > 0)
        .map(([method, value]) => `${prettyLabel(method)}: ₹${Number(value).toFixed(2)}`);

      return parts.length ? parts.join(" | ") : String(tx.payment_method || "split");
    }

    return String(tx.payment_method || "—");
  };

  const downloadCsv = async () => {
    setDownloadingCsv(true);
    try {
      const res = await api.get("/transactions/export/csv", { responseType: "blob" });
      const blob = new Blob([res.data], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `transactions-${new Date().toISOString().slice(0, 10)}.csv`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // no-op
    } finally {
      setDownloadingCsv(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <p className="font-display text-xl text-rista-bark">All Transactions</p>
          <p className="text-xs text-rista-sage">Maintains all generated bills and transaction records.</p>
        </div>
        <button
          onClick={downloadCsv}
          disabled={downloadingCsv}
          className="inline-flex items-center gap-2 rounded-xl bg-rista-bark px-3 py-2 text-xs font-semibold text-white hover:bg-rista-espresso disabled:opacity-60"
        >
          <Download size={14} /> {downloadingCsv ? "Preparing CSV..." : "Download CSV"}
        </button>
      </div>

      <div className="overflow-hidden rounded-2xl border border-rista-cedar/20 shadow-sm">
        <table className="w-full text-sm">
          <thead className="bg-rista-oat text-xs font-semibold uppercase tracking-wide text-rista-sage">
            <tr>
              {["#","Staff","Location","Method","Payment Details","Note","Gross","GST","Net Total","Status","Time"].map((h) => (
                <th key={h} className="px-4 py-3 text-left">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-rista-cedar/10 bg-rista-cream">
            {transactions.map((t) => (
              <tr key={t.id} className="hover:bg-rista-oat/40">
                <td className="px-4 py-3 font-mono text-xs text-rista-sage">#{String(t.id).padStart(4,"0")}</td>
                <td className="px-4 py-3 text-rista-sage">{t.staff_name ?? "—"}</td>
                <td className="px-4 py-3 text-rista-cedar">{t.location}</td>
                <td className="px-4 py-3">{t.payment_method}</td>
                <td className="px-4 py-3 text-xs text-rista-sage">{formatPaymentDetails(t)}</td>
                <td className="px-4 py-3 text-xs text-rista-sage">{t.custom_note || "—"}</td>
                <td className="px-4 py-3">₹{Number(t.total_gross ?? 0).toFixed(2)}</td>
                <td className="px-4 py-3">₹{(Number(t.total_net ?? 0) - Number(t.total_gross ?? 0)).toFixed(2)}</td>
                <td className="px-4 py-3 font-semibold text-rista-bark">₹{Number(t.total_net ?? 0).toFixed(2)}</td>
                <td className="px-4 py-3">
                  <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${t.status === "completed" ? "bg-rista-moss/20 text-rista-moss" : "bg-amber-100 text-amber-700"}`}>
                    {t.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-xs text-rista-sage">
                  {t.created_at ? new Date(t.created_at).toLocaleString() : "—"}
                </td>
              </tr>
            ))}
            {transactions.length === 0 && (
              <tr><td colSpan={11} className="px-4 py-8 text-center text-sm text-rista-sage">No transactions yet.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      <div>
        <p className="mb-3 font-display text-xl text-rista-bark">Staff Shift Opening/Closing Details</p>
        <div className="overflow-hidden rounded-2xl border border-rista-cedar/20 shadow-sm">
          <table className="w-full text-sm">
            <thead className="bg-rista-oat text-xs font-semibold uppercase tracking-wide text-rista-sage">
              <tr>
                {["Shift #","Staff","Status","Opening Cash","Closing Cash","Start Time","End Time"].map((h) => (
                  <th key={h} className="px-4 py-3 text-left">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-rista-cedar/10 bg-rista-cream">
              {shiftHistory.map((s) => (
                <tr key={s.id} className="hover:bg-rista-oat/40">
                  <td className="px-4 py-3 font-mono text-xs text-rista-sage">#{String(s.id).padStart(4, "0")}</td>
                  <td className="px-4 py-3 text-rista-bark">{s.username}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${s.status === "closed" ? "bg-rista-moss/20 text-rista-moss" : "bg-amber-100 text-amber-700"}`}>
                      {s.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">₹{Number(s.opening_cash ?? 0).toFixed(2)}</td>
                  <td className="px-4 py-3">{s.closing_cash != null ? `₹${Number(s.closing_cash).toFixed(2)}` : "—"}</td>
                  <td className="px-4 py-3 text-xs text-rista-sage">{s.start_time ? new Date(s.start_time).toLocaleString() : "—"}</td>
                  <td className="px-4 py-3 text-xs text-rista-sage">{s.end_time ? new Date(s.end_time).toLocaleString() : "—"}</td>
                </tr>
              ))}
              {shiftHistory.length === 0 && (
                <tr><td colSpan={7} className="px-4 py-8 text-center text-sm text-rista-sage">No shift records yet.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────── ROOT COMPONENT ────────────────────────────────────
const TABS = [
  { id: "dashboard",    label: "Dashboard",    Icon: LayoutDashboard },
  { id: "ai",          label: "AI Prediction",Icon: BrainCircuit },
  { id: "staff",       label: "Staff",        Icon: Users },
  { id: "inventory",   label: "Inventory",    Icon: Package },
  { id: "transactions",label: "Transactions", Icon: ScrollText },
];

export default function AdminPage() {
  const { user, logout }            = useAuth();
  const { socket, connected }       = useSocket();
  const navigate                    = useNavigate();
  const [activeTab, setActiveTab]   = useState("dashboard");
  const [transactions, setTransactions] = useState([]);
  const [allTransactions, setAllTransactions] = useState([]);
  const [shiftHistory, setShiftHistory] = useState([]);
  const [analytics, setAnalytics] = useState(null);
  const [activeShifts, setActiveShifts] = useState([]);
  const [txLoading, setTxLoading]   = useState(true);
  const [refreshSignal, setRefreshSignal] = useState(0);
  const [revenueRange, setRevenueRange] = useState("1M");

  const refresh = useCallback(() => {
    Promise.allSettled([
      api.get("/transactions/recent?limit=100"),
      api.get("/transactions/all?limit=2000"),
      api.get(`/transactions/analytics?range=${encodeURIComponent(revenueRange)}`),
      api.get("/shifts/active"),
      api.get("/shifts/history?limit=1000"),
    ])
      .then((results) => {
        const [txRes, allTxRes, analyticsRes, shiftsRes, historyRes] = results;

        if (txRes.status === "fulfilled") {
          setTransactions(txRes.value.data.transactions ?? []);
        }
        if (allTxRes.status === "fulfilled") {
          setAllTransactions(allTxRes.value.data.transactions ?? []);
        }
        if (analyticsRes.status === "fulfilled") {
          setAnalytics(analyticsRes.value.data ?? null);
        }
        if (shiftsRes.status === "fulfilled") {
          setActiveShifts(shiftsRes.value.data.shifts ?? []);
        }
        if (historyRes.status === "fulfilled") {
          setShiftHistory(historyRes.value.data.shifts ?? []);
        }
      })
      .finally(() => setTxLoading(false));
  }, [revenueRange]);

  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 5000);
    return () => clearInterval(timer);
  }, [refresh]);

  useEffect(() => {
    if (!socket) return;

    const triggerRefresh = () => {
      refresh();
      setRefreshSignal((v) => v + 1);
    };

    socket.on("new_order", triggerRefresh);
    socket.on("shift_updated", triggerRefresh);
    socket.on("staff_updated", triggerRefresh);
    socket.on("menu_updated", triggerRefresh);

    return () => {
      socket.off("new_order", triggerRefresh);
      socket.off("shift_updated", triggerRefresh);
      socket.off("staff_updated", triggerRefresh);
      socket.off("menu_updated", triggerRefresh);
    };
  }, [socket, refresh]);

  const handleLogout = () => {
    logout();
    navigate("/", { replace: true });
  };

  const renderTab = () => {
    switch (activeTab) {
      case "dashboard":    return <DashboardTab transactions={transactions} analytics={analytics} activeShiftCount={activeShifts.length} revenueRange={revenueRange} onRevenueRangeChange={setRevenueRange} />;
      case "ai":           return <AiTab />;
      case "staff":        return <StaffTab refreshSignal={refreshSignal} />;
      case "inventory":    return <InventoryTab refreshSignal={refreshSignal} />;
      case "transactions": return <TransactionsTab transactions={allTransactions} shiftHistory={shiftHistory} />;
      default:             return null;
    }
  };

  return (
    <div className="h-screen bg-ristaMesh font-body">
      <header className="flex items-center justify-between border-b border-rista-cedar/20 bg-rista-cream/95 px-4 py-2.5 backdrop-blur">
        <div>
          <p className="font-display text-xl text-rista-bark">Admin Dashboard</p>
          <p className="text-xs text-rista-sage">Live operations and analytics</p>
        </div>
        <div className="flex items-center gap-2">
          <span
            title={connected ? "Live feed connected" : "Reconnecting..."}
            className={`h-2 w-2 rounded-full ${connected ? "bg-rista-moss" : "bg-amber-400"}`}
          />
          <Link to="/" className="rounded-full border border-rista-cedar/25 bg-white px-3 py-1 text-xs font-semibold text-rista-bark hover:bg-rista-oat">
            Home
          </Link>
          <Link to="/staff" className="rounded-full border border-rista-cedar/25 bg-white px-3 py-1 text-xs font-semibold text-rista-bark hover:bg-rista-oat">
            Staff Panel
          </Link>
          <button onClick={handleLogout} className="rounded-full bg-rista-bark px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rista-espresso">
            Sign out
          </button>
        </div>
      </header>

      <div className="flex h-[calc(100vh-58px)] overflow-hidden">
      {/* Sidebar */}
      <aside className="flex w-52 flex-col border-r border-rista-cedar/15 bg-rista-cream/90 py-6">
        <div className="mb-6 px-5">
          <p className="font-display text-xl text-rista-bark">Admin</p>
          <p className="text-xs text-rista-sage">{user?.username}</p>
        </div>
        <nav className="flex flex-col gap-1 px-3">
          {TABS.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? "bg-rista-bark text-white shadow-soft"
                    : "text-rista-espresso hover:bg-rista-oat"
                }`}
              >
                <Icon size={16} />
                {label}
                {active && <ChevronRight size={14} className="ml-auto" />}
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Content */}
      <main className="flex-1 overflow-y-auto p-6">
        {txLoading && activeTab === "dashboard" ? (
          <div className="flex h-64 items-center justify-center text-rista-sage text-sm">
            Loading data…
          </div>
        ) : (
          renderTab()
        )}
      </main>
      </div>
    </div>
  );
}
