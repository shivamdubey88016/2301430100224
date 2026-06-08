import { WebSocketServer } from "ws";
import url from "url";
import { verifyToken, extractUserId } from "./auth.js";

const connections = new Map();
const pendingAcks = new Map();
const ACK_TIMEOUT_MS = 30000;

export const initWebSocket = (server) => {
  const wss = new WebSocketServer({ server, path: "/realtime" });

  wss.on("connection", (ws, req) => {
    const userId = authenticateWs(req);
    if (!userId) {
      ws.close(4001, "Unauthorized");
      return;
    }

    if (!connections.has(userId)) {
      connections.set(userId, new Set());
    }
    connections.get(userId).add(ws);

    ws.send(
      JSON.stringify({
        event: "connected",
        ts: new Date().toISOString(),
        data: { user_id: userId }
      })
    );

    ws.on("message", (raw) => {
      try {
        const msg = JSON.parse(raw.toString());
        if (msg.event === "ack" && msg.id) {
          pendingAcks.delete(`${userId}:${msg.id}`);
        }
      } catch {
        // ignore malformed messages
      }
    });

    ws.on("close", () => {
      const userSockets = connections.get(userId);
      if (userSockets) {
        userSockets.delete(ws);
        if (userSockets.size === 0) {
          connections.delete(userId);
        }
      }
    });
  });

  console.log("WebSocket gateway ready at ws://localhost:<port>/realtime");
  return wss;
};

const authenticateWs = (req) => {
  const parsed = url.parse(req.url, true);
  const token =
    parsed.query.token ||
    (req.headers.authorization || "").replace(/^Bearer\s+/i, "");

  if (!token) return null;

  const payload = verifyToken(token);
  if (!payload) return null;

  return extractUserId(payload);
};

export const pushToUser = (userId, event, notification) => {
  const userSockets = connections.get(String(userId));
  if (!userSockets || userSockets.size === 0) return;

  const envelope = {
    event,
    id: String(notification._id || notification.id),
    ts: new Date().toISOString(),
    data: notification
  };

  const payload = JSON.stringify(envelope);
  userSockets.forEach((ws) => {
    if (ws.readyState === 1) {
      ws.send(payload);
    }
  });

  const ackKey = `${userId}:${envelope.id}`;
  pendingAcks.set(
    ackKey,
    setTimeout(() => {
      console.warn(`No ack received for notification ${envelope.id} (user ${userId})`);
      pendingAcks.delete(ackKey);
    }, ACK_TIMEOUT_MS)
  );
};

export const getConnectionCount = () => {
  let total = 0;
  connections.forEach((set) => {
    total += set.size;
  });
  return total;
};
