function notFound(req, res) {
  res.status(404).json({
    success: false,
    message: `Khong tim thay duong dan API: ${req.method} ${req.originalUrl}`,
  });
}

module.exports = notFound;
