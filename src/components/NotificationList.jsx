const formatDate = (iso) => {
  if (!iso) return "";
  return new Date(iso).toLocaleString();
};

export default function NotificationList({
  notifications,
  onMarkRead,
  onDelete,
  loading
}) {
  if (loading) {
    return <div className="py-12 text-center text-slate-500">Loading notifications…</div>;
  }

  if (!notifications.length) {
    return (
      <div className="rounded-xl bg-white py-12 text-center text-slate-500 shadow-sm ring-1 ring-slate-200">
        No notifications found
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
      <ul className="divide-y divide-slate-100">
        {notifications.map((n) => (
          <li
            key={n._id}
            className={`px-4 py-4 ${!n.is_read ? "bg-blue-50/40" : ""}`}
          >
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
                    {n.type}
                  </span>
                  <span className="text-xs text-slate-400">{formatDate(n.created_at)}</span>
                </div>
                <h3 className="mt-1 text-sm font-semibold text-slate-900">{n.title}</h3>
                <p className="mt-0.5 text-sm text-slate-600">{n.body}</p>
                {n.url && (
                  <a href={n.url} className="mt-1 inline-block text-xs text-blue-600 hover:underline">
                    Open →
                  </a>
                )}
              </div>
              <div className="flex shrink-0 gap-2">
                {!n.is_read && (
                  <button
                    onClick={() => onMarkRead(n._id)}
                    className="text-xs text-blue-600 hover:underline"
                  >
                    Read
                  </button>
                )}
                <button
                  onClick={() => onDelete(n._id)}
                  className="text-xs text-red-500 hover:underline"
                >
                  Delete
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
