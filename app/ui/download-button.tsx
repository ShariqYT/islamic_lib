"use client";

import { useCallback, useState } from "react";
import { Download, LoaderCircle } from "lucide-react";

type DownloadState = "idle" | "checking" | "downloading" | "unavailable";

/**
 * Download link that verifies the file before navigating.
 *
 * Why a client check on top of the server-side check: the page can be cached
 * while a release is being replaced, and a private repository can start
 * answering 404 between renders. The button asks the JSON variant of the
 * download route whether a real file exists, and only then triggers the
 * browser download — in the *same* tab, via a same-origin navigation to the
 * streaming route. If the file is missing or the repo is private, the button
 * disables itself and shows the reason instead of leading to a dead link.
 *
 * `downloadUrl` is the `/api/releases/download/<platform>` route, which streams
 * the asset from our own origin: the browser shows a normal same-tab download
 * and no signed GitHub URL is exposed in the page source.
 */
export function DownloadButton({
  platform,
  label,
  fileName,
  className = "ui-btn",
  unavailableHint,
}: {
  platform: "windows-msi" | "windows-exe" | "android-apk";
  label: string;
  fileName?: string | null;
  className?: string;
  unavailableHint?: string;
}) {
  const [state, setState] = useState<DownloadState>("idle");
  const [message, setMessage] = useState<string | null>(null);

  const start = useCallback(async () => {
    if (state === "checking" || state === "downloading") return;
    setState("checking");
    setMessage(null);
    try {
      const response = await fetch(`/api/releases/download/${platform}?format=json`, {
        headers: { Accept: "application/json" },
        cache: "no-store",
      });
      const payload = (await response.json().catch(() => null)) as
        | { ok?: boolean; url?: string; error?: string }
        | null;
      if (!response.ok || !payload?.ok || !payload.url) {
        setState("unavailable");
        setMessage(payload?.error ?? unavailableHint ?? "This download is not available right now.");
        return;
      }
      setState("downloading");
      // Same tab. `download` keeps the browser from navigating away when the
      // response is same-origin; cross-origin redirects fall back to a normal
      // download navigation, which the route streams from our own host.
      const anchor = document.createElement("a");
      anchor.href = `/api/releases/download/${platform}`;
      if (fileName) anchor.download = fileName;
      anchor.rel = "noopener";
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      setState("idle");
    } catch {
      setState("unavailable");
      setMessage(unavailableHint ?? "Could not reach the download service. Check your connection and try again.");
    }
  }, [platform, fileName, state, unavailableHint]);

  const disabled = state === "unavailable";

  return (
    <span className="download-button-wrap">
      <button
        type="button"
        className={className}
        onClick={start}
        disabled={disabled || state === "checking"}
        aria-disabled={disabled || state === "checking"}
        aria-busy={state === "checking"}
        title={disabled ? message ?? undefined : undefined}
      >
        {state === "checking" ? (
          <LoaderCircle size={15} aria-hidden="true" className="download-button-spinner" />
        ) : (
          <Download size={15} aria-hidden="true" />
        )}{" "}
        {state === "unavailable" ? "Download unavailable" : label}
      </button>
      {disabled && message ? (
        <span className="download-button-error" role="status" aria-live="polite">
          {message}
        </span>
      ) : null}
    </span>
  );
}
