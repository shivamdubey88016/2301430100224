import { useState, useCallback, useEffect } from "react";
import {
  fetchNotifications,
  fetchUnreadCount,
  fetchPriorityTop,
  markRead,
  markAllRead,
  deleteNotification
} from "../api/notifications";

export const useNotifications = (token) => {
  const [notifications, setNotifications] = useState([]);
  const [priorityTop, setPriorityTop] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [meta, setMeta] = useState({ page: 1, per_page: 20, total: 0 });
  const [status, setStatus] = useState("all");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const load = useCallback(
    async (page = 1) => {
      if (!token) return;
      setLoading(true);
      setError(null);
      try {
        const [listRes, countRes, priorityRes] = await Promise.all([
          fetchNotifications(token, { page, per_page: 20, status }),
          fetchUnreadCount(token),
          fetchPriorityTop(token, 10)
        ]);
        setNotifications(listRes.data);
        setMeta(listRes.meta);
        setUnreadCount(countRes.unread_count);
        setPriorityTop(priorityRes.data);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    },
    [token, status]
  );

  useEffect(() => {
    load(1);
  }, [load]);

  const handleMarkRead = async (id) => {
    await markRead(token, id);
    setNotifications((prev) =>
      prev.map((n) => (n._id === id ? { ...n, is_read: true, read_at: new Date().toISOString() } : n))
    );
    setUnreadCount((c) => Math.max(0, c - 1));
  };

  const handleMarkAllRead = async () => {
    await markAllRead(token);
    setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    setUnreadCount(0);
  };

  const handleDelete = async (id) => {
    await deleteNotification(token, id);
    const removed = notifications.find((n) => n._id === id);
    setNotifications((prev) => prev.filter((n) => n._id !== id));
    if (removed && !removed.is_read) {
      setUnreadCount((c) => Math.max(0, c - 1));
    }
  };

  const handleRealtimeEvent = useCallback(
    (envelope) => {
      if (envelope.event === "notification.created") {
        setNotifications((prev) => [envelope.data, ...prev]);
        setUnreadCount((c) => c + 1);
        setPriorityTop((prev) => {
          const next = [envelope.data, ...prev];
          return next.slice(0, 10);
        });
      } else if (envelope.event === "notification.updated") {
        setNotifications((prev) =>
          prev.map((n) => (n._id === envelope.data._id ? envelope.data : n))
        );
      } else if (envelope.event === "notification.deleted") {
        setNotifications((prev) => prev.filter((n) => n._id !== envelope.data.id));
      }
    },
    []
  );

  return {
    notifications,
    priorityTop,
    unreadCount,
    meta,
    status,
    setStatus,
    loading,
    error,
    load,
    handleMarkRead,
    handleMarkAllRead,
    handleDelete,
    handleRealtimeEvent
  };
};
