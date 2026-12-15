import { useEffect, useMemo, useState } from "react";
import { Bug, ChevronRight, Loader2, Send } from "lucide-react";
import { GooeyModal } from "./ui/gooey-modal";
import { Select } from "./ui/select";
import { Textarea } from "./ui/textarea";
import { Input } from "./ui/input";
import { Button } from "./ui/button";
import { usePlayer } from "../stores/player";
import { isNativeDesktop } from "../services/adapters";
import { absoluteUrl, notify, sendFeedback } from "../services/api";
import { themeMode } from "../lib/themes";
import { APP_VERSION } from "../lib/version";
import { formatRecentErrors } from "../lib/errorLog";

const KINDS = [
  { value: "ui", label: "UI bug — layout, buttons or visuals" },
  { value: "error", label: "Error or crash" },
  { value: "suggestion", label: "Suggestion or idea" },
  { value: "content", label: "Content — lyrics, artwork or audio" },
  { value: "other", label: "Something else" },
] as const;
type Kind = (typeof KINDS)[number]["value"];

/**
 * Report a problem — UI bugs, errors, suggestions or content issues.
 * Attaches a small diagnostic block (app version, page, theme/material,
 * recent captured errors) so reports are actionable; the block is sent
 * only when the user presses Send.
 */
export function ReportDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const signedInEmail = usePlayer((s) => s.signedInEmail);
  const page = usePlayer((s) => s.page);
  const theme = usePlayer((s) => s.theme);
  const appearanceMode = usePlayer((s) => s.appearanceMode);
  const accent = usePlayer((s) => s.accent);
  const surfaceMaterial = usePlayer((s) => s.surfaceMaterial);
  const viz = usePlayer((s) => s.viz);
  const visualizerQuality = usePlayer((s) => s.visualizerQuality);
  const speed = usePlayer((s) => s.speed);
  const volume = usePlayer((s) => s.volume);
  const uiLanguage = usePlayer((s) => s.uiLanguage);

  const [kind, setKind] = useState<Kind>("ui");
  const [message, setMessage] = useState("");
  const [email, setEmail] = useState("");
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  const [showDiagnostics, setShowDiagnostics] = useState(false);

  useEffect(() => {
    if (open) return;
    setKind("ui");
    setMessage("");
    setEmail("");
    setSending(false);
    setSendError("");
    setShowDiagnostics(false);
  }, [open]);

  const diagnostics = useMemo(
    () =>
      [
        `IslamicLib desktop v${APP_VERSION} · ${isNativeDesktop ? "Windows app" : "web version"}`,
        `page: ${page} · theme: ${theme} (${themeMode(theme)}) · appearance: ${appearanceMode}`,
        `accent: ${accent} · material: ${surfaceMaterial} · visualizer: ${viz} (${visualizerQuality})`,
        `speed: ${speed}x · volume: ${volume} · language: ${uiLanguage} · signed in: ${signedInEmail ? "yes" : "no"}`,
        `recent errors:\n${formatRecentErrors()}`,
      ].join("\n"),
    [page, theme, appearanceMode, accent, surfaceMaterial, viz, visualizerQuality, speed, volume, uiLanguage, signedInEmail],
  );


  const canSend = message.trim().length >= 10 && !sending;

  const send = async () => {
    if (!canSend) return;
    setSending(true);
    setSendError("");
    try {
      await sendFeedback({
        kind: kind === "ui" || kind === "error" ? "SITE" : "OTHER",
        target: {
          type: "page",
          ref: `/${page}`,
          label: `Desktop app — ${KINDS.find((k) => k.value === kind)?.label ?? "Feedback"}`,
        },
        message: `${message.trim()}\n\n---\n${diagnostics}`,
        email: signedInEmail ? undefined : email.trim() || undefined,
        pageUrl: absoluteUrl(`/${page}`) ?? undefined,
      });
      notify("Thank you — your report was sent.");
      onClose();
    } catch (err) {
      setSendError(err instanceof Error ? err.message : "Could not send the report. Please try again.");
      setSending(false);
    }
  };

  return (
    <GooeyModal open={open} sourceSelector=".window-report"
      title="Report a problem"
      label="Report a problem — UI bugs, errors, suggestions"
      icon={<Bug size={16} />}
      onClose={onClose}
      width={540}
    >
      <p className="report-lede">
        Tell us what went wrong or share an idea. A diagnostic summary is attached when you send, so you can review it first.
      </p>

      <div className="report-field">
        <span className="report-label">What is this about?</span>
        <Select
          ariaLabel="Report kind"
          value={kind}
          onValueChange={(v) => setKind(v as Kind)}
          options={KINDS.map((k) => ({ value: k.value, label: k.label }))}
        />
      </div>

      <div className="report-field">
        <label className="report-label" htmlFor="report-message">What happened? <small>(min 10 characters)</small></label>
        <Textarea
          id="report-message"
          rows={5}
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="e.g. The mini player volume slider jumps to 100 when I press arrow keys…"
          aria-label="Report message"
        />
        <span className="report-message-hint">{message.trim().length < 10 ? `${10 - message.trim().length} more characters needed` : "Ready to send"}</span>
      </div>

      {!signedInEmail && (
        <div className="report-field">
          <label className="report-label" htmlFor="report-email">Your email <small>(optional — for a reply)</small></label>
          <Input
            id="report-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
            aria-label="Reply email"
          />
        </div>
      )}

      <div className="report-diagnostics">
        <button type="button" className="report-diagnostics-toggle" onClick={() => setShowDiagnostics((v) => !v)} aria-expanded={showDiagnostics} aria-controls="report-diagnostics-details">
          <ChevronRight size={12} className={showDiagnostics ? "open" : ""} aria-hidden />
          What gets attached
          <span>{APP_VERSION} · diagnostics</span>
        </button>
        {showDiagnostics && <pre id="report-diagnostics-details" className="report-diagnostics-body">{diagnostics}</pre>}
      </div>

      {sendError && <p className="report-error" role="alert">{sendError}</p>}
      <div className="report-actions">
        <span className="report-footnote">
          {signedInEmail ? `Signed in as ${signedInEmail}` : email.trim() ? "Your email will be included for a reply" : "No reply email provided"}
        </span>
        <Button size="sm" disabled={!canSend} onClick={() => void send()}>
          {sending ? <Loader2 size={14} className="spin" /> : <Send size={14} />}
          {sending ? "Sending…" : "Send report"}
        </Button>
      </div>
    </GooeyModal>
  );
}
