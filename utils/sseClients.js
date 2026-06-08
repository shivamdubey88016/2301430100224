const clients = new Map();

export const addSseClient = (userId, res) => {
  const key = String(userId);
  if (!clients.has(key)) {
    clients.set(key, new Set());
  }

  const userClients = clients.get(key);
  userClients.add(res);

  res.on("close", () => {
    userClients.delete(res);
    if (userClients.size === 0) {
      clients.delete(key);
    }
  });
};

/**
 * Send SSE event with Stage 1 envelope format.
 */
export const sendSseEvent = (userId, eventName, envelope) => {
  const userClients = clients.get(String(userId));
  if (!userClients || userClients.size === 0) {
    return;
  }

  const payload =
    typeof envelope === "object" && envelope.event
      ? envelope
      : {
          event: eventName,
          id: envelope?._id ? String(envelope._id) : undefined,
          ts: new Date().toISOString(),
          data: envelope
        };

  const message = `event: ${eventName}\ndata: ${JSON.stringify(payload)}\n\n`;
  userClients.forEach((res) => {
    try {
      res.write(message);
    } catch {
      // ignore broken SSE connection errors
    }
  });
};
