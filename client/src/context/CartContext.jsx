import { createContext, useContext, useReducer } from "react";

const CartContext = createContext(null);

const GST = 0.05;
const LOUNGE_RATE_PER_HOUR = 250;

const initial = {
  items: [],
  location: "Indoor",
  tableNumber: "",
  loungeActive: false,
  loungeHours: 0,
  customNote: "",
  orderType: "Dine-in", // New: default order type
};

function reducer(state, action) {
  switch (action.type) {
        case "SET_ORDER_TYPE":
          return { ...state, orderType: action.orderType };
    case "ADD_ITEM": {
      // Merge identical item+modifiers combos rather than duplicating rows
      const key = `${action.item.menuItemId}:${JSON.stringify(action.item.modifiers ?? [])}`;
      const idx = state.items.findIndex(
        (i) => `${i.menuItemId}:${JSON.stringify(i.modifiers ?? [])}` === key
      );
      if (idx !== -1) {
        const updated = [...state.items];
        updated[idx] = { ...updated[idx], quantity: updated[idx].quantity + 1 };
        return { ...state, items: updated };
      }
      return { ...state, items: [...state.items, { ...action.item, quantity: 1 }] };
    }
    case "REMOVE_ITEM":
      return { ...state, items: state.items.filter((_, i) => i !== action.index) };
    case "UPDATE_QTY": {
      if (action.qty <= 0) {
        return { ...state, items: state.items.filter((_, i) => i !== action.index) };
      }
      return {
        ...state,
        items: state.items.map((item, i) =>
          i === action.index ? { ...item, quantity: action.qty } : item
        ),
      };
    }
    case "SET_LOCATION": {
      const isLounge = action.location === "Lounge";
      return {
        ...state,
        location: action.location,
        loungeActive: isLounge,
        loungeHours: isLounge ? (state.loungeHours > 0 ? state.loungeHours : 1) : 0,
      };
    }
    case "SET_LOUNGE_HOURS": {
      const hours = Number(action.hours);
      if (!Number.isFinite(hours) || hours <= 0) {
        return state;
      }
      return { ...state, loungeHours: Math.round(hours * 100) / 100 };
    }
    case "SET_TABLE":
      return { ...state, tableNumber: action.tableNumber };
    case "SET_CUSTOM_NOTE":
      return { ...state, customNote: action.customNote };
    case "CLEAR":
      return initial;
    default:
      return state;
  }
}

export function CartProvider({ children }) {
  const [cart, dispatch] = useReducer(reducer, initial);

  const subtotal      = cart.items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);
  const loungeSurcharge = cart.loungeActive
    ? Number((Math.max(cart.loungeHours, 0) * LOUNGE_RATE_PER_HOUR).toFixed(2))
    : 0;
  const totalGross    = subtotal + loungeSurcharge;
  const totalNet      = parseFloat((totalGross * (1 + GST)).toFixed(2));
  const itemCount     = cart.items.reduce((s, i) => s + i.quantity, 0);

  return (
    <CartContext.Provider
      value={{ cart, dispatch, subtotal, loungeSurcharge, totalGross, totalNet, itemCount }}
    >
      {children}
    </CartContext.Provider>
  );
}

export const useCart = () => useContext(CartContext);
