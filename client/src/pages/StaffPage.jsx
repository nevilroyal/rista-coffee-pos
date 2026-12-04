import { useEffect, useState, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Plus, Minus, Trash2, Download, ShoppingBag,
  MapPin, ChevronDown, Wifi
} from "lucide-react";
import api from "../lib/api";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";
import { useSocket } from "../context/SocketContext";
import ShiftModal    from "../components/ShiftModal";
import CloseShiftModal from "../components/CloseShiftModal";
import ModifierModal from "../components/ModifierModal";
import PaymentModal  from "../components/PaymentModal";

const LOCATIONS = ["Indoor", "Outdoor", "Terrace", "Garden", "Lounge"];
const CATEGORIES = ["All", "Coffee", "Tea", "Food", "Dessert", "Cold"];

const menuImageSrc = (item) => item.image_url || "/images/menu/placeholder.jpg";

// ─── Recent Order Card ──────────────────────────────────────────────────────
function OrderCard({ order }) {
  const download = async () => {
    try {
      const res = await api.get(`/transactions/${order.id}/bill`, {
        responseType: "blob",
      });
      const url  = URL.createObjectURL(new Blob([res.data], { type: "application/pdf" }));
      const link = document.createElement("a");
      link.href = url; link.download = `bill-${order.id}.pdf`;
      link.click();
      URL.revokeObjectURL(url);
    } catch { /* silently ignore */ }
  };

  return (
    <div className="flex items-center justify-between rounded-xl border border-rista-cedar/20 bg-rista-cream/80 px-3 py-2.5 text-xs">
      <div>
        <p className="font-semibold text-rista-bark">#{String(order.id).padStart(4, "0")}</p>
        <p className="text-rista-sage">
          {order.location} · {order.payment_method} ·{" "}
          ₹{Number(order.total_net ?? 0).toFixed(2)}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <span
          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
            order.status === "completed"
              ? "bg-rista-moss/20 text-rista-moss"
              : "bg-amber-100 text-amber-700"
          }`}
        >
          {order.status}
        </span>
        <button
          onClick={download}
          title="Download bill"
          className="rounded-lg p-1.5 hover:bg-rista-oat text-rista-cedar"
        >
          <Download size={13} />
        </button>
      </div>
    </div>
  );
}

// ─── Main Component ─────────────────────────────────────────────────────────
export default function StaffPage() {
  const { user, logout }       = useAuth();
  const { socket, connected }  = useSocket();
  const navigate               = useNavigate();
  const {
    cart, dispatch, subtotal, loungeSurcharge, totalGross, totalNet, itemCount
  } = useCart();

  // ── Local state ────────────────────────────────────────────────────────────
  const [menuItems,      setMenuItems]      = useState([]);
  const [category,       setCategory]       = useState("All");
  const [shift,          setShift]          = useState(null);
  const [pendingItem,    setPendingItem]     = useState(null);   // for modifier modal
  const [showCloseShiftModal, setShowCloseShiftModal] = useState(false);
  const [showPayment,    setShowPayment]     = useState(false);
  const [recentOrders,   setRecentOrders]    = useState([]);
  const [submitting,     setSubmitting]      = useState(false);
  const [toast,          setToast]           = useState("");
  const [loungeDurationOption, setLoungeDurationOption] = useState("1");
  const [customLoungeHours, setCustomLoungeHours] = useState("4");

  useEffect(() => {
    if (!cart.loungeActive) return;
    if (cart.loungeHours > 3) {
      setLoungeDurationOption("custom");
      setCustomLoungeHours(String(Math.ceil(cart.loungeHours)));
    } else if (cart.loungeHours >= 1) {
      setLoungeDurationOption(String(Math.round(cart.loungeHours)));
    }
  }, [cart.loungeActive, cart.loungeHours]);

  const refreshMenu = useCallback(() => {
    api.get("/menu")
      .then((r) => setMenuItems(r.data.items ?? []))
      .catch(() => {});
  }, []);

  const refreshCurrentShift = useCallback(() => {
    api.get("/shifts/current")
      .then((r) => setShift(r.data.shift ?? null))
      .catch(() => setShift(null));
  }, []);

  const refreshRecentOrders = useCallback(() => {
    api.get("/transactions/recent")
      .then((r) => setRecentOrders(r.data.transactions ?? []))
      .catch(() => {});
  }, []);

  // ── Fetch menu once ─────────────────────────────────────────────────────────
  useEffect(() => {
    refreshMenu();

    const timer = setInterval(() => {
      refreshMenu();
    }, 10000);

    return () => clearInterval(timer);
  }, [refreshMenu]);

  useEffect(() => {
    refreshCurrentShift();
  }, [refreshCurrentShift]);

  // ── Fetch recent orders once ────────────────────────────────────────────────
  useEffect(() => {
    refreshRecentOrders();

    const timer = setInterval(() => {
      refreshRecentOrders();
    }, 5000);

    return () => clearInterval(timer);
  }, [refreshRecentOrders]);

  // ── Live feed ──────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!socket) return;
    const handleNewOrder = (order) => {
      setRecentOrders((prev) => [order, ...prev].slice(0, 20));
      refreshMenu();
    };
    const handleShiftUpdated = () => {
      refreshCurrentShift();
    };
    const handleMenuUpdated = () => {
      refreshMenu();
    };

    socket.on("new_order", handleNewOrder);
    socket.on("shift_updated", handleShiftUpdated);
    socket.on("menu_updated", handleMenuUpdated);

    return () => {
      socket.off("new_order", handleNewOrder);
      socket.off("shift_updated", handleShiftUpdated);
      socket.off("menu_updated", handleMenuUpdated);
    };
  }, [socket, refreshCurrentShift, refreshMenu]);

  // ── Helpers ────────────────────────────────────────────────────────────────
  const showToast = useCallback((msg) => {
    setToast(msg);
    setTimeout(() => setToast(""), 3000);
  }, []);

  const getCartQtyForMenuItem = useCallback(
    (menuItemId) => cart.items
      .filter((i) => i.menuItemId === menuItemId)
      .reduce((sum, i) => sum + Number(i.quantity || 0), 0),
    [cart.items]
  );

  const filtered =
    category === "All" ? menuItems : menuItems.filter((i) => i.category === category);

  const handleLogout = () => {
    logout();
    navigate("/", { replace: true });
  };

  // ── Shift start ────────────────────────────────────────────────────────────
  const handleShiftStart = async (openingCash) => {
    try {
      const res = await api.post("/shifts/start", { opening_cash: Number(openingCash) });
      setShift(res.data.shift ?? null);
      showToast("Shift started!");
    } catch { showToast("Could not start shift."); }
  };

  const handleShiftClose = async (closingCash) => {
    try {
      await api.post("/shifts/close", { closing_cash: closingCash });
      setShift(null);
      setShowCloseShiftModal(false);
      dispatch({ type: "CLEAR" });
      showToast("Shift closed successfully.");
      logout();
      navigate("/login", { replace: true });
      return true;
    } catch {
      showToast("Could not close shift.");
      return false;
    }
  };

  // ── Add to cart ────────────────────────────────────────────────────────────
  const handleItemClick = (item) => {
    const stock = Number(item.inventory_count ?? 0);
    if (stock <= 0) {
      showToast(`${item.name} is out of stock.`);
      return;
    }
    setPendingItem(item);
  };

  const handleModifierConfirm = (modifiers) => {
    const item = pendingItem;
    if (!item) return;
    const stock = Number(item.inventory_count ?? 0);
    const inCartQty = getCartQtyForMenuItem(item.id);
    if (inCartQty + 1 > stock) {
      showToast(`Only ${stock} remaining for ${item.name}.`);
      setPendingItem(null);
      return;
    }

    dispatch({
      type: "ADD_ITEM",
      item: {
        menuItemId: item.id,
        name:       item.name,
        unitPrice:  Number(item.unit_price),
        modifiers:  modifiers ?? [],
      },
    });
    setPendingItem(null);
    showToast(`${item.name} added`);
  };

  // ── Checkout ───────────────────────────────────────────────────────────────
  const handlePaymentConfirm = async (paymentMethod, splitDetails) => {
    setSubmitting(true);
    setShowPayment(false);
    try {
      const payload = {
        shift_id:        shift?.id ?? null,
        location:        cart.location,
        table_number:    cart.tableNumber || null,
        arrival_time:    null,
        custom_note:     cart.customNote?.trim() || null,
        payment_method:  paymentMethod,
        split_details:   splitDetails,
        lounge_surcharge: loungeSurcharge,
        is_qr_order:     false,
        items: cart.items.map((i) => ({
          menu_item_id: i.menuItemId,
          quantity:     i.quantity,
          modifiers:    i.modifiers?.length ? i.modifiers : undefined,
        })),
      };
      await api.post("/transactions", payload);
      dispatch({ type: "CLEAR" });
      showToast("Order placed successfully!");
    } catch (err) {
      const msg = err.response?.data?.errors
        ? Object.values(err.response.data.errors).flat().join(". ")
        : "Failed to place order.";
      showToast(msg);
    } finally {
      setSubmitting(false);
    }
  };

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="h-screen bg-ristaMesh font-body">
      <header className="flex items-center justify-between border-b border-rista-cedar/20 bg-rista-cream/95 px-4 py-2.5 backdrop-blur">
        <div>
          <p className="font-display text-xl text-rista-bark">Staff Dashboard</p>
          <p className="text-xs text-rista-sage">Live POS panel</p>
        </div>
        <div className="flex items-center gap-2">
          <span
            title={connected ? "Live feed connected" : "Reconnecting..."}
            className={`h-2 w-2 rounded-full ${connected ? "bg-rista-moss" : "bg-amber-400"}`}
          />
          <Link to="/" className="rounded-full border border-rista-cedar/25 bg-white px-3 py-1 text-xs font-semibold text-rista-bark hover:bg-rista-oat">
            Home
          </Link>
          {user?.role === "admin" && (
            <Link to="/admin" className="rounded-full border border-rista-cedar/25 bg-white px-3 py-1 text-xs font-semibold text-rista-bark hover:bg-rista-oat">
              Admin Panel
            </Link>
          )}
          <button onClick={handleLogout} className="rounded-full bg-rista-bark px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rista-espresso">
            Sign out
          </button>
        </div>
      </header>

      <div className="flex h-[calc(100vh-58px)] overflow-hidden">
      {/* Shift modal */}
      {!shift && <ShiftModal onStart={handleShiftStart} />}

      {/* Modifier modal */}
      {pendingItem && (
        <ModifierModal
          item={pendingItem}
          onConfirm={handleModifierConfirm}
          onClose={() => setPendingItem(null)}
        />
      )}

      {/* Close shift modal */}
      {showCloseShiftModal && (
        <CloseShiftModal
          onConfirm={handleShiftClose}
          onClose={() => setShowCloseShiftModal(false)}
        />
      )}

      {/* Payment modal */}
      {showPayment && (
        <PaymentModal
          totalNet={totalNet}
          onConfirm={handlePaymentConfirm}
          onClose={() => setShowPayment(false)}
        />
      )}

      {/* Toast */}
      {toast && (
        <div className="pointer-events-none fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-rista-bark px-5 py-2 text-sm font-medium text-white shadow-soft">
          {toast}
        </div>
      )}

      {/* ── LEFT: Menu panel ─────────────────────────────────────────── */}
      <div className="flex flex-1 flex-col overflow-hidden border-r border-rista-cedar/20">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-rista-cedar/15 bg-rista-cream/90 px-4 py-3">
          <div>
            <p className="font-display text-xl text-rista-bark">Menu</p>
            <p className="text-xs text-rista-sage">Hi, {user?.username}</p>
          </div>
          {shift && (
            <button
              onClick={() => setShowCloseShiftModal(true)}
              className="mr-2 rounded-full border border-rista-cedar/30 bg-white px-3 py-1 text-xs font-semibold text-rista-bark hover:bg-rista-oat"
            >
              Close Shift
            </button>
          )}
          {/* Category tabs */}
          <div className="flex gap-1 overflow-x-auto">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition ${
                  category === cat
                    ? "bg-rista-bark text-white"
                    : "border border-rista-cedar/20 bg-white text-rista-bark hover:bg-rista-oat"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Grid */}
        <div className="flex-1 overflow-y-auto p-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {filtered.map((item) => (
              <button
                key={item.id}
                disabled={Number(item.inventory_count ?? 0) <= 0}
                onClick={() => handleItemClick(item)}
                className="group flex flex-col justify-between rounded-2xl border border-rista-cedar/15 bg-rista-cream p-3 text-left shadow-sm transition hover:shadow-soft hover:-translate-y-0.5 active:scale-[.97] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <img
                  src={menuImageSrc(item)}
                  alt={item.name}
                  className="mb-2 h-24 w-full rounded-xl object-cover"
                  loading="lazy"
                  onError={(e) => {
                    e.currentTarget.src = "/images/menu/placeholder.jpg";
                  }}
                />
                <span className="mb-1 text-[10px] font-semibold uppercase tracking-wide text-rista-cedar">
                  {item.category}
                </span>
                <p className="font-display text-base leading-snug text-rista-bark">{item.name}</p>
                {(() => {
                  const stock = Number(item.inventory_count ?? 0);
                  const threshold = Number(item.low_stock_threshold ?? 5);
                  if (stock <= 0) {
                    return <p className="mt-0.5 text-[10px] font-semibold text-red-500">Out of stock</p>;
                  }
                  if (stock <= threshold) {
                    return <p className="mt-0.5 text-[10px] font-semibold text-amber-600">Low availability: {stock} remaining</p>;
                  }
                  return null;
                })()}
                <p className="mt-2 text-sm font-semibold text-rista-espresso">
                  ₹{Number(item.unit_price).toFixed(2)}
                </p>
              </button>
            ))}
          </div>
        </div>

        {/* Recent orders feed */}
        <div className="border-t border-rista-cedar/15 bg-rista-cream/80 pb-3">
          <div className="flex items-center gap-2 px-4 py-2">
            <Wifi size={13} className="text-rista-moss" />
            <p className="text-xs font-semibold uppercase tracking-widest text-rista-sage">
              Live Feed
            </p>
          </div>
          <div className="max-h-36 space-y-1.5 overflow-y-auto px-4">
            {recentOrders.slice(0, 8).map((o) => (
              <OrderCard key={o.id} order={o} />
            ))}
            {recentOrders.length === 0 && (
              <p className="text-xs text-rista-sage">No orders yet.</p>
            )}
          </div>
        </div>
      </div>

      {/* ── RIGHT: Cart panel ─────────────────────────────────────────── */}
      <div className="flex w-80 flex-col bg-rista-cream shadow-soft lg:w-96">
        {/* Location + table */}
        <div className="border-b border-rista-cedar/15 px-4 py-3">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <MapPin size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-rista-cedar" />
              <select
                value={cart.location}
                onChange={(e) => dispatch({ type: "SET_LOCATION", location: e.target.value })}
                className="w-full rounded-xl border border-rista-cedar/25 bg-white py-2.5 pl-7 pr-8 text-sm font-medium text-rista-bark outline-none focus:border-rista-bark appearance-none"
              >
                {LOCATIONS.map((l) => <option key={l}>{l}</option>)}
              </select>
              <ChevronDown size={13} className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-rista-cedar" />
            </div>
            <input
              value={cart.tableNumber}
              onChange={(e) => dispatch({ type: "SET_TABLE", tableNumber: e.target.value })}
              placeholder="Table #"
              maxLength={6}
              className="w-20 rounded-xl border border-rista-cedar/25 bg-white px-3 py-2.5 text-sm font-medium text-rista-bark outline-none focus:border-rista-bark"
            />
          </div>
          {cart.loungeActive && (
            <div className="mt-2 rounded-lg bg-amber-50 px-3 py-2">
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wide text-amber-700">
                Lounge Duration
              </label>
              <div className="flex gap-2">
                <select
                  value={loungeDurationOption}
                  onChange={(e) => {
                    const value = e.target.value;
                    setLoungeDurationOption(value);
                    if (value === "custom") {
                      const hrs = Number(customLoungeHours);
                      dispatch({ type: "SET_LOUNGE_HOURS", hours: hrs >= 4 ? hrs : 4 });
                    } else {
                      dispatch({ type: "SET_LOUNGE_HOURS", hours: Number(value) });
                    }
                  }}
                  className="flex-1 rounded-lg border border-amber-200 bg-white px-2 py-1.5 text-xs font-medium text-amber-900"
                >
                  <option value="1">1 Hour (Rs. 250)</option>
                  <option value="2">2 Hours (Rs. 500)</option>
                  <option value="3">3 Hours (Rs. 750)</option>
                  <option value="custom">Custom (&gt; 3 Hours)</option>
                </select>
                {loungeDurationOption === "custom" && (
                  <input
                    type="number"
                    min="4"
                    step="1"
                    value={customLoungeHours}
                    onChange={(e) => {
                      setCustomLoungeHours(e.target.value);
                      const hrs = Number(e.target.value);
                      if (Number.isFinite(hrs) && hrs >= 4) {
                        dispatch({ type: "SET_LOUNGE_HOURS", hours: hrs });
                      }
                    }}
                    className="w-24 rounded-lg border border-amber-200 bg-white px-2 py-1.5 text-xs font-medium text-amber-900"
                    placeholder="Hours"
                  />
                )}
              </div>
              <p className="mt-1 text-xs font-semibold text-amber-700">
                Lounge surcharge: ₹{loungeSurcharge.toFixed(2)}
              </p>
            </div>
          )}
        </div>

        {/* Cart items */}
        <div className="flex-1 overflow-y-auto px-4 py-3">
          {cart.items.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-2 text-rista-sage">
              <ShoppingBag size={32} className="opacity-30" />
              <p className="text-sm">Cart is empty</p>
            </div>
          ) : (
            <div className="space-y-2">
              {cart.items.map((item, idx) => (
                <div
                  key={idx}
                  className="flex items-start justify-between rounded-xl bg-rista-oat/60 px-3 py-2"
                >
                  <div className="flex-1 pr-2">
                    <p className="text-sm font-semibold text-rista-bark">{item.name}</p>
                    {item.modifiers?.length > 0 && (
                      <p className="text-[11px] text-rista-sage">{item.modifiers.join(", ")}</p>
                    )}
                    <p className="text-xs font-medium text-rista-cedar">
                      ₹{(item.unitPrice * item.quantity).toFixed(2)}
                    </p>
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => dispatch({ type: "UPDATE_QTY", index: idx, qty: item.quantity - 1 })}
                      className="rounded-lg p-1 hover:bg-rista-cedar/20 text-rista-bark"
                    >
                      <Minus size={13} />
                    </button>
                    <span className="w-5 text-center text-sm font-bold text-rista-bark">
                      {item.quantity}
                    </span>
                    <button
                      onClick={() => {
                        const stock = Number(menuItems.find((m) => m.id === item.menuItemId)?.inventory_count ?? 0);
                        const inCartQty = getCartQtyForMenuItem(item.menuItemId);
                        if (inCartQty >= stock) {
                          showToast(`Only ${stock} remaining for ${item.name}.`);
                          return;
                        }
                        dispatch({ type: "UPDATE_QTY", index: idx, qty: item.quantity + 1 });
                      }}
                      disabled={Number(menuItems.find((m) => m.id === item.menuItemId)?.inventory_count ?? 0) <= getCartQtyForMenuItem(item.menuItemId)}
                      className="rounded-lg p-1 hover:bg-rista-cedar/20 text-rista-bark"
                    >
                      <Plus size={13} />
                    </button>
                    <button
                      onClick={() => dispatch({ type: "REMOVE_ITEM", index: idx })}
                      className="ml-1 rounded-lg p-1 hover:bg-red-50 text-red-400"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Order summary + checkout */}
        {cart.items.length > 0 && (
          <div className="border-t border-rista-cedar/15 px-4 py-4">
            <div className="mb-3">
              <label className="mb-1 block text-[11px] font-semibold uppercase tracking-widest text-rista-sage">
                Custom note
              </label>
              <input
                value={cart.customNote}
                onChange={(e) => dispatch({ type: "SET_CUSTOM_NOTE", customNote: e.target.value })}
                placeholder="Custom note..."
                className="w-full rounded-xl border border-rista-cedar/30 bg-white px-3 py-2 text-sm outline-none focus:border-rista-bark"
              />
            </div>

            <div className="mb-3 space-y-1 text-sm">
              <div className="flex justify-between text-rista-espresso">
                <span>Subtotal ({itemCount} items)</span>
                <span>₹{subtotal.toFixed(2)}</span>
              </div>
              {cart.loungeActive && (
                <div className="flex justify-between text-amber-700">
                  <span>Lounge surcharge ({Number(cart.loungeHours || 0).toFixed(0)} hr)</span>
                  <span>₹{loungeSurcharge.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-rista-sage">
                <span>GST (5%)</span>
                <span>₹{(totalNet - totalGross).toFixed(2)}</span>
              </div>
              <div className="flex justify-between border-t border-rista-cedar/15 pt-2 font-bold text-rista-bark">
                <span>Total</span>
                <span className="font-display text-xl">₹{totalNet.toFixed(2)}</span>
              </div>
            </div>
            <button
              onClick={() => setShowPayment(true)}
              disabled={submitting || !shift}
              className="w-full rounded-2xl bg-rista-bark py-3 text-sm font-semibold text-white shadow-soft transition hover:bg-rista-espresso active:scale-[.98] disabled:opacity-60"
            >
              {submitting ? "Processing…" : !shift ? "Start Shift to Checkout" : "Checkout →"}
            </button>
          </div>
        )}
      </div>
      </div>
    </div>
  );
}
