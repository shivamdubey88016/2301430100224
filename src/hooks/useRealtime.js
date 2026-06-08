import { useEffect, useRef, useCallback } from "react";

/**
 * Hybrid realtime: WebSocket primary, SSE fallback.
 * Uses Vite proxy — WS at /realtime, SSE at /api/v1/realtime/sse
 */
export const useRealtime = (token, onEvent) => {
  const wsRef = useRef(null);
  const sseRef = useRef(null);
  const onEventRef = useRef(onEvent);
  onEventRef.current = onEvent;

  const sendAck = useCallback((id) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ event: "ack", id }));
    }
  }, []);

  useEffect(() => {
    if (!token) return;

    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${window.location.host}/realtime?token=${encodeURIComponent(token)}`;

    const handleMessage = (envelope) => {
      if (envelope.event === "connected") return;
      onEventRef.current?.(envelope);
      if (envelope.id) sendAck(envelope.id);
    };

    const connectSse = () => {
      if (sseRef.current) return;
      const es = new EventSource(`/api/v1/realtime/sse?token=${encodeURIComponent(token)}`);
      sseRef.current = es;

      ["notification.created", "notification.updated", "notification.deleted"].forEach(
        (eventName) => {
          es.addEventListener(eventName, (evt) => {
            try {
              handleMessage(JSON.parse(evt.data));
            } catch {
              // ignore
            }
          });
        }
      );

      es.onerror = () => {
        es.close();
        sseRef.current = null;
      };
    };

    const connectWs = () => {
      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        if (sseRef.current) {
          sseRef.current.close();
          sseRef.current = null;
        }
      };

      ws.onmessage = (evt) => {
        try {
          handleMessage(JSON.parse(evt.data));
        } catch {
          // ignore
        }
      };

      ws.onerror = () => ws.close();

      ws.onclose = () => {
        wsRef.current = null;
        connectSse();
      };
    };

    connectWs();

    return () => {
      wsRef.current?.close();
      sseRef.current?.close();
      wsRef.current = null;
      sseRef.current = null;
    };
  }, [token, sendAck]);

  return { sendAck };
};
