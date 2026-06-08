const API_BASE = import.meta.env.VITE_API_URL || "";

const headers = (token) => ({
  "Content-Type": "application/json",
  Accept: "application/json",
  Authorization: `Bearer ${token}`
});

const request = async (path, token, options = {}) => {
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers: { ...headers(token), ...options.headers }
  });

  if (res.status === 204) return null;

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || "Request failed");
  }
  return data;
};

export const fetchNotifications = (token, params = {}) => {
  const query = new URLSearchParams(params).toString();
  return request(`/api/v1/notifications?${query}`, token);
};

export const fetchUnreadCount = (token) =>
  request("/api/v1/notifications/unread_count", token);

export const fetchPriorityTop = (token, n = 10) =>
  request(`/api/v1/notifications/priority_top?n=${n}`, token);

export const markRead = (token, id) =>
  request(`/api/v1/notifications/${id}`, token, {
    method: "PATCH",
    body: JSON.stringify({ is_read: true })
  });

export const markAllRead = (token) =>
  request("/api/v1/notifications/mark-all-read", token, {
    method: "POST",
    body: JSON.stringify({})
  });

export const deleteNotification = (token, id) =>
  request(`/api/v1/notifications/${id}`, token, { method: "DELETE" });

export const fetchPreferences = (token) =>
  request("/api/v1/notifications/preferences", token);

export const updatePreferences = (token, body) =>
  request("/api/v1/notifications/preferences", token, {
    method: "PATCH",
    body: JSON.stringify(body)
  });
