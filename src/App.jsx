import { useState, useEffect } from "react";
import NotificationBell from "./components/NotificationBell";
import NotificationList from "./components/NotificationList";
import PriorityInbox from "./components/PriorityInbox";
import PreferencesPanel from "./components/PreferencesPanel";
import { useNotifications } from "./hooks/useNotifications";
import { useRealtime } from "./hooks/useRealtime";
import { login } from "./api/auth";

const STORAGE_KEY = "notification_token";
const DEFAULT_USER_ID = "3887c1a6-4fbe-4962-b2d8-21f5dca54c62";

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem(STORAGE_KEY) || "");
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState(null);
  const [panelOpen, setPanelOpen] = useState(true);

  const {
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
  } = useNotifications(token);

  useRealtime(token, handleRealtimeEvent);

  const doLogin = async (userId = DEFAULT_USER_ID) => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const data = await login(userId);
      localStorage.setItem(STORAGE_KEY, data.token);
      setToken(data.token);
      setUser(data.user);
    } catch (err) {
      setAuthError(err.message);
    } finally {
      setAuthLoading(false);
    }
  };

  useEffect(() => {
    if (!token) {
      doLogin();
    }
  }, []);

  const logout = () => {
    localStorage.removeItem(STORAGE_KEY);
    setToken("");
    setUser(null);
  };

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-4">
          <div>
            <h1 className="text-lg font-bold text-slate-900">Afford Medical Notifications</h1>
            <p className="text-xs text-slate-500">
              {user ? `${user.name || "Student"} · ${user.email || user.id}` : "MERN Stack — Stages 1–6"}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {token && (
              <button onClick={logout} className="text-xs text-slate-500 hover:text-slate-700">
                Logout
              </button>
            )}
            <NotificationBell count={unreadCount} onClick={() => setPanelOpen((o) => !o)} />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-6">
        {authLoading && (
          <div className="mb-4 text-center text-sm text-slate-500">Signing in…</div>
        )}

        {authError && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 ring-1 ring-red-200">
            {authError}
            <button onClick={() => doLogin()} className="ml-3 underline">
              Retry
            </button>
          </div>
        )}

        {(error || authError) && error && (
          <div className="mb-4 rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700 ring-1 ring-red-200">
            {error}
          </div>
        )}

        {panelOpen && token && (
          <div className="grid gap-6 lg:grid-cols-3">
            <div className="lg:col-span-2 space-y-4">
              <div className="flex flex-wrap items-center gap-3">
                {["all", "unread", "read"].map((s) => (
                  <button
                    key={s}
                    onClick={() => setStatus(s)}
                    className={`rounded-full px-3 py-1 text-xs font-medium capitalize ${
                      status === s
                        ? "bg-slate-900 text-white"
                        : "bg-white text-slate-600 ring-1 ring-slate-200"
                    }`}
                  >
                    {s}
                  </button>
                ))}
                <button
                  onClick={handleMarkAllRead}
                  className="ml-auto text-xs text-blue-600 hover:underline"
                >
                  Mark all read
                </button>
              </div>

              <NotificationList
                notifications={notifications}
                onMarkRead={handleMarkRead}
                onDelete={handleDelete}
                loading={loading}
              />

              {meta.total > meta.per_page && (
                <div className="flex justify-center gap-2">
                  <button
                    disabled={meta.page <= 1}
                    onClick={() => load(meta.page - 1)}
                    className="rounded-lg bg-white px-3 py-1 text-sm ring-1 ring-slate-200 disabled:opacity-40"
                  >
                    Previous
                  </button>
                  <span className="py-1 text-sm text-slate-500">
                    Page {meta.page} of {Math.ceil(meta.total / meta.per_page)}
                  </span>
                  <button
                    disabled={meta.page * meta.per_page >= meta.total}
                    onClick={() => load(meta.page + 1)}
                    className="rounded-lg bg-white px-3 py-1 text-sm ring-1 ring-slate-200 disabled:opacity-40"
                  >
                    Next
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-4">
              <PriorityInbox items={priorityTop} onMarkRead={handleMarkRead} />
              <PreferencesPanel token={token} />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
