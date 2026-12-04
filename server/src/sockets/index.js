/** Module-level singleton so controllers can call getIo() without circular deps. */
let _io = null;

/**
 * Initialises the Socket.io server and registers all event handlers.
 * Called once from src/index.js immediately after the Server is created.
 * @param {import("socket.io").Server} io
 */
export const init = (io) => {
  _io = io;

  io.on("connection", (socket) => {
    socket.emit("system:ready", { message: "Socket connected" });

    // Staff POS subscribes to the shared orders room to receive new_order events
    socket.on("orders:subscribe", () => {
      socket.join("orders-room");
    });

    socket.on("disconnect", () => {
      // no-op — Socket.io handles room cleanup automatically
    });
  });

  return io;
};

/**
 * Returns the initialised Socket.io Server instance.
 * Returns null if init() has not been called yet.
 * @returns {import("socket.io").Server | null}
 */
export const getIo = () => _io;

// Backwards-compatible alias used in the existing index.js bootstrap
export { init as registerSocketHandlers };

