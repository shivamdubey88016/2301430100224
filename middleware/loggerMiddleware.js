import { Log } from "../utils/logger.js";

export const loggerMiddleware = async (
  req,
  res,
  next
) => {
  await Log(
    "backend",
    "info",
    "middleware",
    `${req.method} ${req.originalUrl}`
  );

  next();
};