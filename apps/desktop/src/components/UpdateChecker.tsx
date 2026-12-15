import { useEffect, useState, type ReactNode } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  ExternalLink,
  RefreshCw,
  Download as ContextIcon,
} from "lucide-react";
import { APP_VERSION } from "../lib/version";
import { openExternal } from "../lib/openExternal";
import { notify } from "../services/api";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { isNativeDesktop } from "../services/adapters";
import {
  checkForAppUpdates,
  compareSemver,
  getLastUpdateCheck,
  GITHUB_RELEASES_URL,
  type UpdateCheckResult,
} from "../services/updater";
import { Button } from "./ui/button";

/** Parse inline Markdown (**bold**, `code`, [label](url), *italic*) into React nodes. */
function renderInlineMarkdown(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const tokenRe =
    /(\*\*([^*]+)\*\*)|(`([^`]+)`)|(\[([^\]]+)\]\((https?:\/\/[^\s)]+)\))|(\*([^*]+)\*)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = tokenRe.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    if (match[1]) {
      nodes.push(<strong key={`b-${key++}`}>{match[2]}</strong>);
    } else if (match[3]) {
      nodes.push(
        <code key={`c-${key++}`} className="md-inline-code">
          {match[4]}
        </code>,
      );
    } else if (match[5]) {
      const label = match[6]!;
      const url = match[7]!;
      nodes.push(
        <a
          key={`a-${key++}`}
          href={url}
          className="md-link"
          onClick={(e) => {
            e.preventDefault();
            openExternal(url);
          }}
        >
          {label}
        </a>,
      );
    } else if (match[8]) {
      nodes.push(<em key={`i-${key++}`}>{match[9]}</em>);
    }
    lastIndex = tokenRe.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

/** Structured Markdown renderer for GitHub Release Notes (headings, tables, lists, dividers, paragraphs). */
function ReleaseNotesMarkdown({ markdown }: { markdown: string }) {
  const lines = markdown.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const raw = lines[i]!;
    const trimmed = raw.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push(<hr key={`hr-${key++}`} className="md-hr" />);
      i++;
      continue;
    }

    // Headings (# .. ####)
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1]!.length;
      const content = renderInlineMarkdown(headingMatch[2]!);
      if (level === 1 || level === 2) {
        blocks.push(
          <h3 key={`h-${key++}`} className="md-h2">
            {content}
          </h3>,
        );
      } else if (level === 3) {
        blocks.push(
          <h4 key={`h-${key++}`} className="md-h3">
            {content}
          </h4>,
        );
      } else {
        blocks.push(
          <h5 key={`h-${key++}`} className="md-h4">
            {content}
          </h5>,
        );
      }
      i++;
      continue;
    }

    // Markdown Table (| col | col |)
    if (trimmed.startsWith("|") && trimmed.endsWith("|")) {
      const tableLines: string[] = [];
      while (i < lines.length && lines[i]!.trim().startsWith("|")) {
        tableLines.push(lines[i]!.trim());
        i++;
      }
      const parseRow = (row: string) =>
        row
          .replace(/^\|/, "")
          .replace(/\|$/, "")
          .split("|")
          .map((cell) => cell.trim());

      const header = tableLines[0] ? parseRow(tableLines[0]) : [];
      const bodyStart =
        tableLines[1] && /^[\s|:-]+$/.test(tableLines[1]) ? 2 : 1;
      const bodyRows = tableLines.slice(bodyStart).map(parseRow);

      blocks.push(
        <div key={`tbl-${key++}`} className="md-table-wrap">
          <table className="md-table">
            {header.length > 0 && (
              <thead>
                <tr>
                  {header.map((cell, cIdx) => (
                    <th key={cIdx}>{renderInlineMarkdown(cell)}</th>
                  ))}
                </tr>
              </thead>
            )}
            <tbody>
              {bodyRows.map((row, rIdx) => (
                <tr key={rIdx}>
                  {row.map((cell, cIdx) => (
                    <td key={cIdx}>{renderInlineMarkdown(cell)}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>,
      );
      continue;
    }

    // Unordered list (* or -)
    if (/^[-*]\s+/.test(trimmed)) {
      const listItems: string[] = [];
      while (i < lines.length && /^[-*]\s+/.test(lines[i]!.trim())) {
        listItems.push(lines[i]!.trim().replace(/^[-*]\s+/, ""));
        i++;
      }
      blocks.push(
        <ul key={`ul-${key++}`} className="md-ul">
          {listItems.map((item, idx) => (
            <li key={idx}>{renderInlineMarkdown(item)}</li>
          ))}
        </ul>,
      );
      continue;
    }

    // Ordered list (1. )
    if (/^\d+\.\s+/.test(trimmed)) {
      const listItems: string[] = [];
      while (i < lines.length && /^\d+\.\s+/.test(lines[i]!.trim())) {
        listItems.push(lines[i]!.trim().replace(/^\d+\.\s+/, ""));
        i++;
      }
      blocks.push(
        <ol key={`ol-${key++}`} className="md-ol">
          {listItems.map((item, idx) => (
            <li key={idx}>{renderInlineMarkdown(item)}</li>
          ))}
        </ol>,
      );
      continue;
    }

    // Paragraph
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i]!.trim() !== "" &&
      !lines[i]!.trim().startsWith("#") &&
      !lines[i]!.trim().startsWith("|") &&
      !/^[-*]\s+/.test(lines[i]!.trim()) &&
      !/^\d+\.\s+/.test(lines[i]!.trim()) &&
      !/^(-{3,}|\*{3,}|_{3,})$/.test(lines[i]!.trim())
    ) {
      paraLines.push(lines[i]!.trim());
      i++;
    }
    blocks.push(
      <p key={`p-${key++}`} className="md-p">
        {renderInlineMarkdown(paraLines.join(" "))}
      </p>,
    );
  }

  return <div className="md-preview">{blocks}</div>;
}

export function UpdateChecker({ compact = false, settings = false }: { compact?: boolean; settings?: boolean }) {
  const [result, setResult] = useState<UpdateCheckResult | null>(() =>
    getLastUpdateCheck(),
  );
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState("");
  const [notesExpanded, setNotesExpanded] = useState(false);
  const [downloadProgress, setDownloadProgress] = useState<number | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const downloadInstaller = async () => {
    if (downloadProgress !== null) {
      setCancelling(true);
      try { await invoke("cancel_installer_download"); } catch { notify("Could not cancel the download."); }
      return;
    }
    if (!isNativeDesktop) { openExternal(result?.releaseUrl ?? GITHUB_RELEASES_URL); return; }
    setDownloadProgress(0);
    let unlisten: (() => void) | undefined;
    try {
      unlisten = await listen<{ downloaded: number; total: number }>("installer-download-progress", ({ payload }) => {
        if (payload.total > 0) setDownloadProgress(Math.min(100, Math.floor(payload.downloaded * 100 / payload.total)));
      });
      await invoke("download_and_open_installer");
      notify("The installer has opened. Follow its prompts to complete the update.");
    } catch (error) {
      notify("Could not download the update. Try again or visit the release page.");
    } finally { unlisten?.(); setDownloadProgress(null); setCancelling(false); }
  };

  useEffect(() => {
    if (!result) {
      let cancelled = false;
      setChecking(true);
      void checkForAppUpdates()
        .then((res) => { if (!cancelled) { setChecking(false); setResult(res); setCheckError(""); if (res.hasUpdate) setNotesExpanded(true); } })
        .catch(() => { if (!cancelled) { setChecking(false); setCheckError("Could not check for updates. Check your connection and try again."); } });
      return () => { cancelled = true; };
    } else if (result.hasUpdate) {
      setNotesExpanded(true);
    }
  }, [result]);

  const runCheck = async () => {
    setChecking(true);
    setCheckError("");
    try {
      const res = await checkForAppUpdates();
      setResult(res);
      if (res.hasUpdate) {
        setNotesExpanded(true);
        notify(`Update available: IslamicLib ${res.tagName} is ready to download.`);
      } else {
        notify(compareSemver(APP_VERSION, res.latestVersion) > 0 ? `Installed v${APP_VERSION} is newer than the latest release ${res.tagName}.` : `You're on the latest version (v${APP_VERSION}).`);
      }
    } catch {
      setCheckError("Could not check for updates. Check your connection and try again.");
      notify("Could not check for updates. Please try again.");
    } finally {
      setChecking(false);
    }
  };

  return (
    <div className={`update-checker-card${compact ? " is-compact" : ""}${settings ? " update-checker-settings" : ""}`}>
      {settings && <div className="update-settings-heading"><span className="update-settings-icon" aria-hidden="true"><RefreshCw size={19}/></span><div><span className="eyebrow">RELEASES</span><h3>App updates</h3><p>Check for a newer desktop release.</p></div></div>}
      <div className="update-checker-top" aria-busy={checking}>
        <div className="update-checker-meta">
          <div className="update-checker-badges">
            <span className="update-version-pill">v{APP_VERSION}</span>
            {checkError ? <span className="update-status-pill is-error">Check unavailable</span> : checking ? <span className="update-status-pill">Checking…</span> : result ? (
              result.hasUpdate ? (
                <span className="update-status-pill is-available">
                  <ContextIcon size={11} /> New release {result.tagName} available
                </span>
              ) : (
                <span className="update-status-pill is-current">
                  <CheckCircle2 size={11} /> {compareSemver(APP_VERSION, result.latestVersion) > 0 ? "Ahead of latest release" : "Up to date"}
                </span>
              )
            ) : (
              <span className="update-status-pill">Update status not checked</span>
            )}
          </div>
          <div className="update-checker-title">
            {!checkError && result?.hasUpdate
              ? `${result.name} is ready to install`
              : "IslamicLib Desktop for Windows"}
          </div>
          <div className="update-checker-sub">
            {checkError ? checkError : result?.hasUpdate
              ? `Installed: v${APP_VERSION} · Latest: v${result.latestVersion}${
                  result.publishedAt
                    ? ` · Released ${new Date(result.publishedAt).toLocaleDateString()}`
                    : ""
                }`
              : result
                ? `Installed v${APP_VERSION} · Latest release ${result.tagName}${compareSemver(APP_VERSION, result.latestVersion) > 0 ? " · Installed version is newer" : ""}`
                : "Checks for the latest version of IslamicLib for Windows."}
          </div>
        </div>

        {result?.hasUpdate && isNativeDesktop ? (
          <p>Use the same installer type you used originally. Keep your current installation until you have verified the update.</p>
        ) : null}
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
              disabled={cancelling}
              onClick={() => void downloadInstaller()}
            >
              <Download size={13} /> {downloadProgress === null ? `Download update ${result.tagName}` : cancelling ? "Cancelling…" : `Cancel download · ${downloadProgress}%`}
            </Button>
          ) : null}
          <Button
              size="sm"
              variant="ghost"
              onClick={() => openExternal(result?.releaseUrl ?? GITHUB_RELEASES_URL)}
            >
              <ExternalLink size={13} /> Other installer options
            </Button>
        </div>
      </div>

      {settings && <div className="update-settings-facts" aria-label="Version details"><div><span>INSTALLED</span><b>v{APP_VERSION}</b><small>Desktop app</small></div><div><span>LATEST RELEASE</span><b>{result && !checkError ? result.tagName : "—"}</b><small>{result && !checkError ? "Latest checked release" : checkError ? "Check unavailable" : "Waiting for a check"}</small></div><div><span>LAST CHECKED</span><b>{result && Number.isFinite(result.checkedAt) && result.checkedAt > 0 ? new Date(result.checkedAt).toLocaleDateString() : "—"}</b><small>{checkError && result ? "Last successful check" : result ? "On this device" : "Not checked yet"}</small></div></div>}
      {result?.notes ? (
        <div className="update-checker-notes">
          <button
            type="button"
            className="update-notes-toggle"
            aria-expanded={notesExpanded}
            onClick={() => setNotesExpanded((v) => !v)}
          >
            <b>What&apos;s new in {result.tagName}</b>
            <span>
              {notesExpanded ? (
                <>
                  Hide notes <ChevronUp size={14} />
                </>
              ) : (
                <>
                  View release notes <ChevronDown size={14} />
                </>
              )}
            </span>
          </button>
          {notesExpanded && <ReleaseNotesMarkdown markdown={result.notes} />}
        </div>
      ) : null}
    </div>
  );
}
