export const getHealth = (req, res) => {
  res.status(200).json({
    service: "rista-coffee-server",
    status: "ok",
    timestamp: new Date().toISOString(),
  });
};
