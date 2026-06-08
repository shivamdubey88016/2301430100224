/**
 * Restricts notification creation to service tokens.
 * User JWTs cannot call POST /notifications (batch send).
 */
export const serviceAuthMiddleware = (req, res, next) => {
  if (!req.user?.isService) {
    return res.status(403).json({
      error: {
        code: "forbidden",
        message: "This endpoint requires a service token",
        details: {}
      }
    });
  }
  next();
};
