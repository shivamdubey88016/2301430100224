import http from "http";
import express from "express";
import mongoose from "mongoose";
import dotenv from "dotenv";
import cors from "cors";
import productRoutes from "./routes/productRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";
import authRoutes from "./routes/authRoutes.js";
import { loggerMiddleware } from "./middleware/loggerMiddleware.js";
import { authMiddleware } from "./middleware/authMiddleware.js";
import { errorMiddleware } from "./middleware/errorMiddleware.js";
import { openSseStream } from "./controllers/notificationController.js";
import { initCache } from "./services/cacheService.js";
import { initWebSocket } from "./utils/wsGateway.js";
import { startNotificationWorker } from "./workers/notificationWorker.js";

dotenv.config();

const app = express();
const server = http.createServer(app);

app.use(
  cors({
    origin: ["http://localhost:5173", "http://127.0.0.1:5173"],
    credentials: true
  })
);
app.use(express.json());
app.use(loggerMiddleware);

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "notification-platform" });
});

app.use("/api/v1/auth", authRoutes);
app.use("/api/products", productRoutes);
app.use("/api/v1/notifications", authMiddleware, notificationRoutes);
app.get("/api/v1/realtime/sse", authMiddleware, openSseStream);

app.use(errorMiddleware);

const MONGO_URI = process.env.MONGO_URI;
const PORT = process.env.PORT || 5000;

if (!MONGO_URI) {
  console.error("MONGO_URI is required in .env");
  process.exit(1);
}

const bootstrap = async () => {
  await mongoose.connect(MONGO_URI);
  console.log("Connected to MongoDB");

  await initCache();
  startNotificationWorker();
  initWebSocket(server);

  server.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    console.log(`Auth:     http://localhost:${PORT}/api/v1/auth/login`);
    console.log(`REST API: http://localhost:${PORT}/api/v1/notifications`);
    console.log(`SSE:      http://localhost:${PORT}/api/v1/realtime/sse`);
    console.log(`WebSocket: ws://localhost:${PORT}/realtime?token=<jwt>`);
  });
};

bootstrap().catch((error) => {
  console.error("Startup error:", error.message);
  process.exit(1);
});
