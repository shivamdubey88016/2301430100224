import { verifyToken, buildUserFromPayload } from "../utils/auth.js";

export const authMiddleware = (req, res, next) => {
  const authHeader =
    req.headers.authorization ||
    req.headers.Authorization ||
    (req.query.token ? `Bearer ${req.query.token}` : null);

  if (!authHeader) {
    return res.status(401).json({
      error: {
        code: "authorization_required",
        message: "An authorization header is required",
        details: {}
      }
    });
  }

  const [scheme, token] = authHeader.split(" ");
  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({
      error: {
        code: "invalid_authorization_header",
        message: "Authorization header must be in the format 'Bearer <token>'",
        details: {}
      }
    });
  }

  if (!process.env.JWT_SECRET) {
    return res.status(500).json({
      error: {
        code: "jwt_secret_missing",
        message: "Server is not configured with JWT_SECRET",
        details: {}
      }
    });
  }

  const payload = verifyToken(token);
  if (!payload) {
    return res.status(401).json({
      error: {
        code: "invalid_token",
        message: "Invalid authorization token",
        details: {}
      }
    });
  }

  req.user = buildUserFromPayload(payload);

  if (!req.user.id) {
    return res.status(401).json({
      error: {
        code: "invalid_token",
        message: "Authorization token does not contain a valid user identifier",
        details: {}
      }
    });
  }

  next();
};
