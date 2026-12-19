import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "./ui/button";
import { Modal } from "./ui/modal";
import { commitDesktopSync, prepareDesktopSync, type SyncPreview } from "../services/desktop-sync";
import { planSync, type SyncConflict } from "../lib/sync-plan";

function describeSide(side: unknown): string {
  if (typeof side !== "object" || !side || !("present" in side)) return "Unavailable";
  if (!(side as { present: boolean }).present) return "Removed";
  const value = (side as { value?: unknown }).value;
  const text = typeof value === "string" ? value : JSON.stringify(value);
  return (text ?? "Empty").slice(0, 500);
}
function conflictKey(conflict: SyncConflict) { return JSON.stringify([conflict.area, conflict.id]); }

export function DesktopSyncControl() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [preview, setPreview] = useState<SyncPreview | null>(null);
  const [choices, setChoices] = useState<Record<string, "local" | "remote">>({});
  const start = async () => {
    setBusy(true); setMessage("");
    try { setChoices({}); setPreview(await prepareDesktopSync()); }
    catch (error) { setMessage(error instanceof Error ? error.message : "Could not prepare sync."); }
    finally { setBusy(false); }
  };
  const plan = preview ? planSync(preview.base, preview.local, preview.remote, choices) : null;
  const commit = async () => {
    if (!preview || !plan?.data || busy) return;
    setBusy(true); setMessage("");
    try { await commitDesktopSync(preview, choices); setPreview(null); setMessage("Desktop backup synced."); }
    catch (error) { setPreview(null); setMessage(error instanceof Error ? error.message : "Sync failed. Please try again."); }
    finally { setBusy(false); }
  };
  return <div className="account-settings-sync">
    <p className="account-settings-description">Sync a desktop backup of playlists, favorites, recently played, listening insights, download references and selected appearance and playback settings. Audio files, paths and artwork are not uploaded. Website playlists, favorites and history are separate from this backup.</p>
    <Button size="sm" variant="ghost" disabled={busy} onClick={() => void start()}><RotateCcw size={14} /> {busy ? "Syncing…" : "Sync desktop backup"}</Button>
    {message && <p role="status" className="account-settings-description">{message}</p>}
    {preview && <Modal title="Review desktop sync" onClose={() => { if (!busy) setPreview(null); }} width={660}>
      <p>Sync this device’s data with <strong>{preview.email}</strong>? Your files stay on this device. Data currently on this device may have been created while signed into another account.</p>
      {preview.conflicts.length > 0 && <p>Choose which version to keep for each conflict. Cancel leaves both copies unchanged.</p>}
      <div style={{ maxHeight: "45vh", overflowY: "auto", display: "grid", gap: 14 }}>
        {preview.conflicts.map((conflict) => {
          const key = conflictKey(conflict);
          if (conflict.area === "Missing track metadata") return <p key={key} role="alert">A track referenced in your library is missing metadata. Sync cannot safely continue.</p>;
          return <fieldset key={key} style={{ border: "1px solid var(--border)", borderRadius: 12, padding: 12, minWidth: 0 }}>
            <legend>{conflict.area}: {conflict.id}</legend>
            {(["local", "remote"] as const).map((choice) => <label key={choice} style={{ display: "block", overflowWrap: "anywhere", margin: "8px 0" }}>
              <input type="radio" name={key} checked={choices[key] === choice} onChange={() => setChoices((old) => ({ ...old, [key]: choice }))} /> {choice === "local" ? "This device" : "Account"}: {describeSide(conflict[choice])}
            </label>)}
          </fieldset>;
        })}
      </div>
      {plan && !plan.data && choices && <p role="status">Resolve every conflict before syncing.</p>}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginTop: 16 }}><Button disabled={!plan?.data || busy} onClick={() => void commit()}>{busy ? "Syncing…" : "Confirm sync"}</Button><Button variant="ghost" disabled={busy} onClick={() => setPreview(null)}>Cancel</Button></div>
    </Modal>}
  </div>;
}
