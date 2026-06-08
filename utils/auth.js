import jwt from "jsonwebtoken";

/**
 * Extract user id from JWT payload — supports local tokens and
 * Afford Medical external token shape (clientID / MapClaims.sub).
 */
export const extractUserId = (payload) => {
  if (!payload) return null;
  return (
    payload.sub ||
    payload.user_id ||
    payload.userId ||
    payload.clientID ||
    payload.MapClaims?.sub ||
    null
  );
};

export const verifyToken = (token) => {
  const secret = process.env.JWT_SECRET;
  if (!secret || !token) return null;

  try {
    return jwt.verify(token, secret);
  } catch {
    return null;
  }
};

export const signToken = (payload, expiresIn = "7d") => {
  return jwt.sign(payload, process.env.JWT_SECRET, { expiresIn });
};

export const buildUserFromPayload = (payload) => ({
  id: extractUserId(payload),
  email: payload.email || payload.MapClaims?.email || null,
  name: payload.name || payload.MapClaims?.name || null,
  roles: payload.roles || [],
  isService:
    payload.isService === true ||
    payload.service === true ||
    payload.role === "service"
});
