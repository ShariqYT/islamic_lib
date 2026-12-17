"use client";

import { useId, useRef, useState, type FormEvent, type ReactNode, type RefObject } from "react";
import { useOriginDialog } from "@/app/ui/use-origin-dialog";
import * as Dialog from "@radix-ui/react-dialog";
import { useSession } from "next-auth/react";
import { BellRing, CheckCircle2, CircleAlert, Flag, LoaderCircle, MessageSquareWarning, Send, X } from "lucide-react";
import { useI18n } from "@/app/ui/i18n";
import { SelectField } from "@/app/ui/select";
import { showToast } from "@/app/ui/toast-viewport";
import type { FeedbackKind, FeedbackTargetType } from "@/lib/feedback/kinds";

export type FeedbackTarget = { type: FeedbackTargetType; ref: string; label: string };

/** The categories offered for each kind of page, most likely first. */
export const feedbackKindsFor: Record<FeedbackTargetType, FeedbackKind[]> = {
  verse: ["QURAN_TEXT", "QURAN_TRANSLATION", "TAFSIR", "AUDIO", "OTHER"],
  tafsir: ["TAFSIR", "QURAN_TRANSLATION", "QURAN_TEXT", "OTHER"],
  track: ["NASHEED_LYRICS", "NASHEED_DETAILS", "AUDIO", "OTHER"],
  page: ["QURAN_TEXT", "QURAN_TRANSLATION", "TAFSIR", "NASHEED_LYRICS", "NASHEED_DETAILS", "AUDIO", "REMINDERS", "SITE", "OTHER"],
};

/**
 * The report / correction form. Used inside {@link FeedbackDialog} and inline on the public feedback page.
 * Guests can leave an optional email; signed-in listeners are notified when a reviewer resolves the report.
 */
export function FeedbackForm({ target, defaultKind, onSent, onCancel, inline = false }: {
  target: FeedbackTarget;
  defaultKind?: FeedbackKind;
  onSent?: () => void;
  onCancel?: () => void;
  inline?: boolean;
}) {
  const { t } = useI18n();
  const f = t.feedback;
  const { status } = useSession();
  const kinds = feedbackKindsFor[target.type];
  const [kind, setKind] = useState<FeedbackKind>(defaultKind && kinds.includes(defaultKind) ? defaultKind : kinds[0]);
  const [message, setMessage] = useState("");
  const [suggestion, setSuggestion] = useState("");
  const [email, setEmail] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const id = useId();
  const signedIn = status === "authenticated";

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (message.trim().length < 10) {
      setError(f.tooShort);
      return;
    }
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          target,
          message,
          suggestion,
          email: signedIn ? "" : email.trim(),
          pageUrl: `${window.location.pathname}${window.location.hash}`.slice(0, 500),
        }),
      });
      const result: { error?: string } = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || f.failed);
      showToast(f.sent, "success", { description: f.sentBody });
      setMessage("");
      setSuggestion("");
      if (inline) setSent(true);
      onSent?.();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : f.failed);
    } finally {
      setPending(false);
    }
  }

  if (sent) {
    return (
      <div className="feedback-sent" role="status">
        <span className="feedback-sent-icon"><CheckCircle2 size={26} aria-hidden="true" /></span>
        <h2>{f.thanksTitle}</h2>
        <p>{f.sentBody}</p>
        <button className="ui-btn ui-btn-secondary" type="button" onClick={() => setSent(false)}>{f.sendAnother}</button>
      </div>
    );
  }

  return (
    <form className="feedback-form" onSubmit={submit} noValidate>
      <p className="feedback-target"><span>{f.about}</span><strong dir="auto">{target.label}</strong></p>
      <div className="ui-field">
        <span className="ui-label" id={`${id}-kind`}>{f.category}</span>
        <SelectField aria-labelledby={`${id}-kind`} value={kind} onValueChange={(value) => setKind(value as FeedbackKind)} options={kinds.map((value) => ({ value, label: f.kinds[value] }))} />
      </div>
      <div className="ui-field">
        <label className="ui-label" htmlFor={`${id}-message`}>{f.message}<small>{message.trim().length}/2000</small></label>
        <textarea
          className="ui-textarea"
          id={`${id}-message`}
          rows={5}
          maxLength={2_000}
          required
          dir="auto"
          value={message}
          placeholder={f.messagePlaceholder}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          onChange={(event) => { setMessage(event.currentTarget.value); if (error) setError(""); }}
        />
      </div>
      <div className="ui-field">
        <label className="ui-label" htmlFor={`${id}-suggestion`}>{f.suggestion}<small>{f.optional}</small></label>
        <textarea className="ui-textarea" id={`${id}-suggestion`} rows={5} maxLength={4_000} dir="auto" value={suggestion} placeholder={f.suggestionPlaceholder} onChange={(event) => setSuggestion(event.currentTarget.value)} />
      </div>
      {signedIn ? (
        <p className="ui-hint feedback-hint"><BellRing size={13} aria-hidden="true" /> {f.signedInHint}</p>
      ) : (
        <div className="ui-field">
          <label className="ui-label" htmlFor={`${id}-email`}>{f.email}<small>{f.optional}</small></label>
          <input className="ui-input" id={`${id}-email`} type="email" inputMode="email" autoComplete="email" dir="ltr" maxLength={254} value={email} onChange={(event) => setEmail(event.currentTarget.value)} aria-describedby={`${id}-email-hint`} />
          <p className="ui-hint" id={`${id}-email-hint`}>{f.emailHint}</p>
        </div>
      )}
      {error ? <p className="ui-alert feedback-error" data-tone="danger" id={`${id}-error`} role="alert"><CircleAlert size={16} aria-hidden="true" /><span>{error}</span></p> : null}
      <div className="ui-dialog-actions feedback-actions">
        {onCancel ? <button className="ui-btn ui-btn-secondary" type="button" onClick={onCancel}>{f.cancel}</button> : null}
        <button className="ui-btn" type="submit" disabled={pending}>
          {pending ? <LoaderCircle className="ui-spinner" size={15} aria-hidden="true" /> : <Send size={15} aria-hidden="true" />} {pending ? f.sending : f.submit}
        </button>
      </div>
    </form>
  );
}

/** A controlled report dialog — one instance can serve a whole list (for example every verse of a surah). */
export function FeedbackDialog({ open, onOpenChange, target, defaultKind, origin }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  target: FeedbackTarget | null;
  defaultKind?: FeedbackKind;
  origin?: RefObject<HTMLElement | null>;
}) {
  const { t } = useI18n();
  const f = t.feedback;
  const motion = useOriginDialog(() => onOpenChange(false), origin);
  return (
    <Dialog.Root open={open && Boolean(target)} onOpenChange={(next) => { if (!next) motion.close(); else onOpenChange(true); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="ui-dialog-overlay" />
        <Dialog.Content ref={motion.mount} className="ui-dialog ui-dialog-wide feedback-dialog origin-dialog">
          <span className="ui-dialog-icon" data-tone="warning"><MessageSquareWarning size={22} aria-hidden="true" /></span>
          <Dialog.Title className="ui-dialog-title">{f.title}</Dialog.Title>
          <Dialog.Description className="ui-dialog-description">{f.description}</Dialog.Description>
          <Dialog.Close asChild><button className="ui-icon-btn ui-dialog-close" type="button" aria-label={t.common.close}><X size={16} aria-hidden="true" /></button></Dialog.Close>
          <div className="ui-dialog-body">
            {target ? <FeedbackForm key={`${target.type}:${target.ref}`} target={target} defaultKind={defaultKind} onSent={motion.close} onCancel={motion.close} /> : null}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/** A self-contained "Report a mistake" trigger for single spots such as a recording page or the tafsir drawer. */
export function FeedbackButton({ target, defaultKind, variant = "button", label, className, children }: {
  target: FeedbackTarget;
  defaultKind?: FeedbackKind;
  variant?: "button" | "link" | "icon";
  label?: string;
  className?: string;
  children?: ReactNode;
}) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const text = label ?? t.feedback.open;
  const classes = variant === "icon" ? "ui-icon-btn" : variant === "link" ? "feedback-link" : "ui-btn ui-btn-secondary";
  return (
    <>
      <button ref={triggerRef} className={[classes, className].filter(Boolean).join(" ")} type="button" onClick={() => setOpen(true)} aria-haspopup="dialog" aria-label={variant === "icon" ? text : undefined} title={variant === "icon" ? text : undefined}>
        {children ?? <><Flag size={variant === "link" ? 13 : 15} aria-hidden="true" />{variant === "icon" ? null : <span>{text}</span>}</>}
      </button>
      <FeedbackDialog open={open} onOpenChange={setOpen} target={target} defaultKind={defaultKind} origin={triggerRef} />
    </>
  );
}
