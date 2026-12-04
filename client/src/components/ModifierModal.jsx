import { useState } from "react";
import { X, Plus } from "lucide-react";

const COMMON_MODIFIERS = [
  "Oat Milk", "Almond Milk", "Extra Shot", "Decaf",
  "Less Sugar", "No Sugar", "Extra Foam", "Iced",
];

export default function ModifierModal({ item, onConfirm, onClose }) {
  const [selected, setSelected] = useState([]);
  const [custom, setCustom]     = useState("");

  const toggle = (mod) =>
    setSelected((prev) =>
      prev.includes(mod) ? prev.filter((m) => m !== mod) : [...prev, mod]
    );

  const addCustom = () => {
    const val = custom.trim();
    if (val && !selected.includes(val)) setSelected((p) => [...p, val]);
    setCustom("");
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
        <div className="mb-4 flex items-start justify-between">
          <div>
            <h3 className="font-display text-2xl text-rista-bark">{item.name}</h3>
            <p className="text-sm text-rista-sage">₹{Number(item.unit_price).toFixed(2)}</p>
          </div>
          <button onClick={onClose} className="rounded-full p-1.5 text-rista-cedar hover:bg-rista-oat">
            <X size={18} />
          </button>
        </div>

        <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-rista-sage">
          Customise
        </p>
        <div className="flex flex-wrap gap-2">
          {COMMON_MODIFIERS.map((mod) => (
            <button
              key={mod}
              onClick={() => toggle(mod)}
              className={`rounded-full border px-3 py-1 text-xs font-medium transition ${
                selected.includes(mod)
                  ? "border-rista-bark bg-rista-bark text-white"
                  : "border-rista-cedar/30 bg-white text-rista-bark hover:border-rista-bark"
              }`}
            >
              {mod}
            </button>
          ))}
        </div>

        {/* Custom modifier input */}
        <div className="mt-3 flex gap-2">
          <input
            value={custom}
            onChange={(e) => setCustom(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addCustom()}
            placeholder="Custom note…"
            className="flex-1 rounded-xl border border-rista-cedar/30 bg-white px-3 py-2 text-sm outline-none focus:border-rista-bark"
          />
          <button
            onClick={addCustom}
            className="rounded-xl bg-rista-oat px-3 py-2 text-rista-bark hover:bg-rista-cedar/20"
          >
            <Plus size={16} />
          </button>
        </div>

        <button
          onClick={() => {
            const note = custom.trim();
            const merged = note && !selected.includes(note) ? [...selected, note] : selected;
            onConfirm(merged.length ? merged : null);
          }}
          className="mt-5 w-full rounded-2xl bg-rista-bark py-3 text-sm font-semibold text-white shadow-soft transition hover:bg-rista-espresso active:scale-[.98]"
        >
          Add to Order
        </button>
      </div>
    </div>
  );
}
