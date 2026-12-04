import { useState } from "react";
import { X, CreditCard, Smartphone, Banknote } from "lucide-react";

const METHODS = [
  { key: "Cash",  label: "Cash",  icon: Banknote },
  { key: "UPI",   label: "UPI",   icon: Smartphone },
  { key: "Card",  label: "Card",  icon: CreditCard },
];

export default function PaymentModal({ totalNet, onConfirm, onClose }) {
  const [method,  setMethod]  = useState("UPI");
  const [isSplit, setIsSplit] = useState(false);
  const [splits,  setSplits]  = useState({ Cash: "", UPI: "", Card: "" });

  const splitTotal = Object.values(splits).reduce(
    (s, v) => s + (parseFloat(v) || 0),
    0
  );
  const remaining = parseFloat((totalNet - splitTotal).toFixed(2));

  const updateSplit = (k, v) => setSplits((p) => ({ ...p, [k]: v }));

  const canConfirm = isSplit ? remaining === 0 : true;

  const handleConfirm = () => {
    if (!canConfirm) return;
    if (isSplit) {
      const details = Object.fromEntries(
        Object.entries(splits)
          .filter(([, v]) => parseFloat(v) > 0)
          .map(([k, v]) => [k, parseFloat(v)])
      );
      onConfirm("Split", details);
    } else {
      onConfirm(method, null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-rista-bark/40 backdrop-blur-sm sm:items-center"
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-t-3xl bg-rista-cream p-6 shadow-soft sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-display text-2xl text-rista-bark">Payment</h3>
          <button onClick={onClose} className="rounded-full p-1.5 hover:bg-rista-oat text-rista-cedar">
            <X size={18} />
          </button>
        </div>

        <div className="mb-4 flex items-center justify-between rounded-2xl bg-rista-oat px-4 py-3">
          <span className="text-sm font-medium text-rista-espresso">Total (incl. GST)</span>
          <span className="font-display text-2xl font-semibold text-rista-bark">
            ₹{totalNet.toFixed(2)}
          </span>
        </div>

        {/* Split toggle */}
        <label className="mb-3 flex cursor-pointer items-center gap-2 text-sm text-rista-bark">
          <input
            type="checkbox"
            checked={isSplit}
            onChange={(e) => setIsSplit(e.target.checked)}
            className="accent-rista-bark"
          />
          Split payment
        </label>

        {!isSplit ? (
          <div className="grid grid-cols-3 gap-2">
            {METHODS.map(({ key, label, icon: Icon }) => (
              <button
                key={key}
                onClick={() => setMethod(key)}
                className={`flex flex-col items-center gap-1.5 rounded-2xl border py-4 text-xs font-semibold transition ${
                  method === key
                    ? "border-rista-bark bg-rista-bark text-white"
                    : "border-rista-cedar/25 bg-white text-rista-bark hover:border-rista-bark"
                }`}
              >
                <Icon size={18} />
                {label}
              </button>
            ))}
          </div>
        ) : (
          <div className="space-y-2">
            {METHODS.map(({ key, label, icon: Icon }) => (
              <div key={key} className="flex items-center gap-3">
                <Icon size={15} className="text-rista-cedar shrink-0" />
                <span className="w-12 text-xs font-medium text-rista-bark">{label}</span>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={splits[key]}
                  onChange={(e) => updateSplit(key, e.target.value)}
                  placeholder="0"
                  className="flex-1 rounded-xl border border-rista-cedar/30 bg-white px-3 py-2 text-sm outline-none focus:border-rista-bark"
                />
              </div>
            ))}
            <p
              className={`text-right text-xs font-semibold ${
                remaining === 0 ? "text-rista-moss" : "text-amber-600"
              }`}
            >
              {remaining === 0
                ? "✓ Fully allocated"
                : remaining > 0
                ? `₹${remaining.toFixed(2)} remaining`
                : `₹${Math.abs(remaining).toFixed(2)} over`}
            </p>
          </div>
        )}

        <button
          onClick={handleConfirm}
          disabled={!canConfirm}
          className="mt-5 w-full rounded-2xl bg-rista-bark py-3 text-sm font-semibold text-white shadow-soft transition hover:bg-rista-espresso active:scale-[.98] disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Confirm Payment
        </button>
      </div>
    </div>
  );
}
