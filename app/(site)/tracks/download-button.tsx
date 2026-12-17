"use client";

import { useContext, useState } from "react";
import { SessionContext } from "next-auth/react";
import { Download, LoaderCircle } from "lucide-react";
import { requestListenAccess } from "@/app/player/listen-gate";
import { showToast } from "@/app/ui/toast-viewport";
import { useI18n } from "@/app/ui/i18n";

/** Saves the audio file (only rendered when the uploader allowed downloads); guests are asked to sign in first. */
export function DownloadTrackButton({ slug, title }: { slug: string; title: string }) {
  const status = useContext(SessionContext)?.status ?? "loading";
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);

  async function download() {
    if (status !== "authenticated") {
      requestListenAccess({ title, action: () => void download() });
      return;
    }
    if (busy) return;
    setBusy(true);
    try {
      const response = await fetch(`/api/catalog/tracks/${encodeURIComponent(slug)}/download?format=json`, { cache: "no-store" });
      const body = (await response.json().catch(() => ({}))) as { url?: string; filename?: string };
      if (!response.ok || typeof body.url !== "string") {
        showToast(t.track.downloadFailed, "error");
        return;
      }
      showToast(t.track.downloadStarted, "success", { description: t.track.downloadNote });
      // The signed link is served as an attachment, so the browser saves the file and the page stays put.
      const link = document.createElement("a");
      link.href = body.url;
      link.rel = "noopener";
      link.download = body.filename ?? "";
      document.body.append(link);
      link.click();
      link.remove();
    } catch {
      showToast(t.track.downloadFailed, "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <button className="ui-btn ui-btn-secondary ui-btn-lg" type="button" onClick={() => void download()} title={t.track.downloadTitle} aria-busy={busy || undefined} disabled={busy}>
      {busy ? <LoaderCircle className="ui-spinner" size={16} aria-hidden="true" /> : <Download size={16} aria-hidden="true" />} {busy ? t.track.downloadPreparing : t.track.download}
    </button>
  );
}
