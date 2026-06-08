const TYPE_COLORS = {
  placement: "bg-purple-100 text-purple-800",
  result: "bg-blue-100 text-blue-800",
  event: "bg-emerald-100 text-emerald-800"
};

const typeBadge = (type) =>
  TYPE_COLORS[type?.toLowerCase()] || "bg-slate-100 text-slate-700";

export default function PriorityInbox({ items, onMarkRead }) {
  if (!items.length) {
    return (
      <div className="rounded-xl bg-white p-6 text-center text-slate-500 shadow-sm ring-1 ring-slate-200">
        No priority notifications
      </div>
    );
  }

  return (
    <div className="rounded-xl bg-white shadow-sm ring-1 ring-slate-200">
      <div className="border-b border-slate-100 px-4 py-3">
        <h2 className="text-sm font-semibold text-slate-900">Priority Inbox</h2>
        <p className="text-xs text-slate-500">Top unread by type weight & recency</p>
      </div>
      <ul className="divide-y divide-slate-100">
        {items.map((n) => (
          <li
            key={n._id}
            className="flex items-start gap-3 px-4 py-3 hover:bg-slate-50"
          >
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className={`rounded px-2 py-0.5 text-xs font-medium ${typeBadge(n.type)}`}>
                  {n.type}
                </span>
                {!n.is_read && <span className="h-2 w-2 rounded-full bg-blue-500" />}
              </div>
              <p className="mt-1 truncate text-sm font-medium text-slate-900">{n.title}</p>
              <p className="truncate text-xs text-slate-500">{n.body}</p>
            </div>
            <button
              onClick={() => onMarkRead(n._id)}
              className="shrink-0 text-xs text-blue-600 hover:underline"
            >
              Mark read
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
