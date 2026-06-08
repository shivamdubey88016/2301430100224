import { useEffect, useState } from "react";
import { fetchPreferences, updatePreferences } from "../api/notifications";

export default function PreferencesPanel({ token }) {
  const [channels, setChannels] = useState({ "in-app": true, email: false, sms: false });
  const [mutedTypes, setMutedTypes] = useState("");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!token) return;
    fetchPreferences(token).then((prefs) => {
      setChannels(prefs.channels || { "in-app": true, email: false, sms: false });
      setMutedTypes((prefs.muted_types || []).join(", "));
    });
  }, [token]);

  const handleSave = async () => {
    setSaving(true);
    setMessage("");
    try {
      await updatePreferences(token, {
        channels,
        muted_types: mutedTypes
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
      });
      setMessage("Preferences saved");
    } catch (err) {
      setMessage(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-slate-200">
      <h2 className="text-sm font-semibold text-slate-900">Notification Preferences</h2>
      <div className="mt-3 space-y-2">
        {Object.entries(channels).map(([key, enabled]) => (
          <label key={key} className="flex items-center gap-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={enabled}
              onChange={(e) => setChannels({ ...channels, [key]: e.target.checked })}
              className="rounded border-slate-300"
            />
            {key}
          </label>
        ))}
      </div>
      <div className="mt-3">
        <label className="text-xs text-slate-500">Muted types (comma-separated)</label>
        <input
          type="text"
          value={mutedTypes}
          onChange={(e) => setMutedTypes(e.target.value)}
          placeholder="marketing, system"
          className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
        />
      </div>
      <button
        onClick={handleSave}
        disabled={saving}
        className="mt-4 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
      >
        {saving ? "Saving…" : "Save preferences"}
      </button>
      {message && <p className="mt-2 text-xs text-slate-500">{message}</p>}
    </div>
  );
}
