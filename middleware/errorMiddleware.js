export const errorMiddleware = (err, _req, res, _next) => {
  console.error(err);
  res.status(err.status || 500).json({
    error: {
      code: err.code || "internal_error",
      message: err.message || "Internal server error",
      details: {}
    }
  });
};

export const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};
