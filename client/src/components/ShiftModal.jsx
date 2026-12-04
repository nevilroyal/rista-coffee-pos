import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Wallet } from "lucide-react";
import { useAuth } from "../context/AuthContext";

export default function ShiftModal({ onStart }) {
  const [opening, setOpening] = useState("");
  const [error,   setError]   = useState("");
  const navigate = useNavigate();
  const { logout } = useAuth();

  const submit = () => {
    const val = parseFloat(opening);
    if (isNaN(val) || val < 0) { setError("Enter a valid cash amount (≥ 0)"); return; }
    onStart(val);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-rista-bark/50 backdrop-blur-sm">
      <div className="w-full max-w-sm rounded-3xl border border-rista-cedar/25 bg-rista-cream p-8 shadow-soft">
        <div className="mb-6 flex flex-col items-center gap-2">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-rista-oat">
            <Wallet size={26} className="text-rista-bark" />
          </div>
          <h2 className="font-display text-2xl text-rista-bark">Start Shift</h2>
          <p className="text-center text-sm text-rista-espresso/70">
            Enter the opening cash float to begin your shift.
          </p>
        </div>

        <label className="mb-1 block text-xs font-semibold uppercase tracking-widest text-rista-sage">
          Opening Cash (₹)
        </label>
        <input
          type="number"
          min="0"
          step="50"
          value={opening}
          onChange={(e) => { setOpening(e.target.value); setError(""); }}
          onKeyDown={(e) => e.key === "Enter" && submit()}
          placeholder="e.g. 2000"
          className="w-full rounded-xl border border-rista-cedar/30 bg-white px-4 py-3 text-lg font-semibold text-rista-bark outline-none focus:border-rista-bark"
          autoFocus
        />
        {error && <p className="mt-1 text-xs text-red-500">{error}</p>}

        <button
          onClick={submit}
          className="mt-5 w-full rounded-2xl bg-rista-bark py-3 text-sm font-semibold text-white shadow-soft transition hover:bg-rista-espresso active:scale-[.98]"
        >
          Begin Shift
        </button>

        <div className="mt-3 text-center">
          <button
            type="button"
            onClick={() => {
              logout();
              navigate("/login", { replace: true });
            }}
            className="text-xs font-semibold text-rista-cedar hover:text-rista-bark"
          >
            Back to Sign In
          </button>
        </div>
      </div>
    </div>
  );
}
