import { useState } from "react";
import { Wallet } from "lucide-react";

export default function CloseShiftModal({ onConfirm, onClose }) {

  const [closing, setClosing] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  const submit = async () => {
    const val = parseFloat(closing);
    if (Number.isNaN(val) || val < 0) {
      setError("Enter a valid cash amount (>= 0)");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const ok = await onConfirm(val);
      if (!ok) {
        setError("Could not close shift. Please try again.");
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-rista-bark/50 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-3xl border border-rista-cedar/25 bg-rista-cream p-8 shadow-soft">
        <div className="mb-6 flex flex-col items-center gap-2">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-rista-oat">
            <Wallet size={26} className="text-rista-bark" />
          </div>
          <h2 className="font-display text-2xl text-rista-bark">Close Shift</h2>
          <p className="text-center text-sm text-rista-espresso/70">
            Enter the closing cash amount to complete your shift.
          </p>
        </div>

        <label className="mb-1 block text-xs font-semibold uppercase tracking-widest text-rista-sage">
          Closing Cash (₹)
        </label>
        <input
          type="number"
          min="0"
          step="50"
          value={closing}
          onChange={(e) => {
            setClosing(e.target.value);
            setError("");
          }}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          placeholder="e.g. 4200"
          className="w-full rounded-xl border border-rista-cedar/30 bg-white px-4 py-3 text-lg font-semibold text-rista-bark outline-none focus:border-rista-bark"
          autoFocus
        />
        {error && <p className="mt-1 text-xs text-red-500">{error}</p>}

        <div className="mt-5 flex gap-2">
          <button
            onClick={onClose}
            disabled={saving}
            className="w-1/2 rounded-2xl border border-rista-cedar/30 bg-white py-3 text-sm font-semibold text-rista-bark transition hover:bg-rista-oat disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            onClick={submit}
            disabled={saving}
            className="w-1/2 rounded-2xl bg-rista-bark py-3 text-sm font-semibold text-white shadow-soft transition hover:bg-rista-espresso active:scale-[.98] disabled:opacity-60"
          >
            {saving ? "Closing..." : "Close Shift"}
          </button>
        </div>
      </div>
    </div>
  );
}