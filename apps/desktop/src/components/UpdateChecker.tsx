import { useState } from "react";
import {
  CheckCircle2,
  Download,
  ExternalLink,
  RefreshCw,
  Sparkles,
} from "lucide-react";
import { APP_VERSION } from "../lib/version";
import { openExternal } from "../lib/openExternal";
import { absoluteUrl, notify } from "../services/api";
import {
  checkForAppUpdates,
  getLastUpdateCheck,
  GITHUB_RELEASES_URL,
  type UpdateCheckResult,
} from "../services/updater";
import { Button } from "./ui/button";

export function UpdateChecker({ compact = false }: { compact?: boolean }) {
  const [result, setResult] = useState<UpdateCheckResult | null>(() =>
    getLastUpdateCheck(),
  );
  const [checking, setChecking] = useState(false);

  const runCheck = async () => {
    setChecking(true);
    try {
      const res = await checkForAppUpdates();
      setResult(res);
      if (res.hasUpdate) {
        notify(`Update available: IslamicLib ${res.tagName} is ready to download.`);
      } else {
        notify(`You're on the latest version (v${APP_VERSION}).`);
      }
    } catch {
      notify("Could not reach GitHub Releases right now.");
    } finally {
      setChecking(false);
    }
  };

  const downloadUrl =
    result?.windowsInstallerUrl ??
    result?.windowsMsiUrl ??
    result?.releaseUrl ??
    absoluteUrl("/app") ??
    GITHUB_RELEASES_URL;

  return (
    <div className={`update-checker-card${compact ? " is-compact" : ""}`}>
      <div className="update-checker-top">
        <div className="update-checker-meta">
          <div className="update-checker-badges">
            <span className="update-version-pill">v{APP_VERSION}</span>
            {result ? (
              result.hasUpdate ? (
                <span className="update-status-pill is-available">
                  <Sparkles size={11} /> New release {result.tagName} available
                </span>
              ) : (
                <span className="update-status-pill is-current">
                  <CheckCircle2 size={11} /> Up to date
                </span>
              )
            ) : (
              <span className="update-status-pill">Production build</span>
            )}
          </div>
          <div className="update-checker-title">
            {result?.hasUpdate
              ? `${result.name} is ready to install`
              : "IslamicLib Desktop for Windows"}
          </div>
          <div className="update-checker-sub">
            {result?.hasUpdate
              ? `Installed: v${APP_VERSION} · Latest: v${result.latestVersion}${
                  result.publishedAt
                    ? ` · Released ${new Date(result.publishedAt).toLocaleDateString()}`
                    : ""
                }`
              : result
                ? `Checked just now · Latest release on GitHub is ${result.tagName}`
                : "Checks GitHub Releases & IslamicLib servers for newer Windows installers (.exe / .msi)."}
          </div>
        </div>

        <div className="update-checker-actions">
          <Button
            size="sm"
            variant={result?.hasUpdate ? "ghost" : "default"}
            disabled={checking}
            onClick={() => void runCheck()}
          >
            <RefreshCw size={13} className={checking ? "spin" : ""} />{" "}
            {checking ? "Checking…" : "Check for updates"}
          </Button>
          {result?.hasUpdate ? (
            <Button
              size="sm"
              variant="default"
              onClick={() => openExternal(downloadUrl)}
            >
              <Download size={13} /> Download {result.tagName}
            </Button>
          ) : (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => openExternal(result?.releaseUrl ?? GITHUB_RELEASES_URL)}
            >
              <ExternalLink size={13} /> Release notes
            </Button>
          )}
        </div>
      </div>

      {result?.hasUpdate && result.notes ? (
        <div className="update-checker-notes">
          <b>What&apos;s new in {result.tagName}</b>
          <p>{result.notes}</p>
        </div>
      ) : null}
    </div>
  );
}
