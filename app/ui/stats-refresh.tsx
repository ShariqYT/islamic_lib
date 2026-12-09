"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
export function StatsRefresh() {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const router = useRouter();
  async function refresh() {
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/admin/stats/sync", { method: "POST" });
      if (!response.ok) throw new Error("Could not refresh counts. Check GitHub and database configuration.");
      setMessage("Download counts refreshed.");
      router.refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Could not refresh counts."); }
    finally { setBusy(false); }
  }
  return <div><button className="ui-btn ui-btn-secondary" disabled={busy} onClick={() => void refresh()} type="button">{busy ? "Refreshing…" : "Refresh download counts"}</button>{message && <p role="status">{message}</p>}</div>;
}
