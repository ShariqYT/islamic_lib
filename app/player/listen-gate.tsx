"use client";

import Link from "next/link";
import { useI18n } from "@/app/ui/i18n";
import { useCallback, useContext, useEffect, useRef, useState } from "react";
import { SessionContext, useSession } from "next-auth/react";
import * as Dialog from "@radix-ui/react-dialog";
import { Headphones, ListMusic, LockKeyhole, FileText as ContextIcon, X } from "lucide-react";

type ListenGateRequest = {
  /** Title of the recording the visitor tried to play, shown in the prompt. */
  title?: string;
  /** Runs automatically if the visitor turns out to be signed in (for example while the session is still loading). */
  action?: () => void;
};

const eventName = "islamiclib:listen-gate";

/** Opens the shared "Sign in to listen" dialog. */
export function requestListenAccess(request: ListenGateRequest = {}) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<ListenGateRequest>(eventName, { detail: request }));
}

/**
 * Listening requires an account. Wrap every playback action with the returned guard:
 * signed-in listeners play immediately, everyone else sees the sign-in prompt.
 */
export function useListenGate() {
  // Read the context directly so components that render outside a SessionProvider (tests, isolated
  // previews) degrade to the sign-in prompt instead of throwing.
  const status = useContext(SessionContext)?.status ?? "loading";
  return useCallback((action: () => void, options: { title?: string; allowOffline?: boolean } = {}) => {
    if (status === "authenticated" || (options.allowOffline && typeof navigator !== "undefined" && !navigator.onLine)) {
      action();
      return true;
    }
    requestListenAccess({ title: options.title, action });
    return false;
  }, [status]);
}

export function ListenGateHost() {
  const { status } = useSession();
  const { t } = useI18n();
  const [request, setRequest] = useState<ListenGateRequest | null>(null);
  const [callbackUrl, setCallbackUrl] = useState("/");
  const [open, setOpen] = useState(false);
  const pending = useRef<ListenGateRequest | null>(null);

  useEffect(() => {
    function receive(event: Event) {
      const detail = (event as CustomEvent<ListenGateRequest>).detail ?? {};
      pending.current = detail;
      // Read the location when the prompt opens (not during render) so the root layout stays prerenderable.
      setCallbackUrl(`${window.location.pathname}${window.location.search}`);
      setRequest(detail);
      setOpen(true);
    }
    window.addEventListener(eventName, receive);
    return () => window.removeEventListener(eventName, receive);
  }, []);

  // A click can land before the session request settles; continue playback once it confirms the account.
  useEffect(() => {
    const action = pending.current?.action;
    if (status !== "authenticated" || !action) return;
    pending.current = null;
    const timer = window.setTimeout(() => {
      setOpen(false);
      action();
    }, 0);
    return () => window.clearTimeout(timer);
  }, [status, open]);

  const query = `callbackUrl=${encodeURIComponent(callbackUrl || "/")}`;

  return (
    <Dialog.Root open={open} onOpenChange={(next) => { setOpen(next); if (!next) pending.current = null; }}>
      <Dialog.Portal>
        <Dialog.Overlay className="ui-dialog-overlay" />
        <Dialog.Content className="ui-dialog listen-gate" aria-describedby="listen-gate-description">
          <Dialog.Close className="listen-gate-close" aria-label={t.common.close}><X size={17} aria-hidden="true" /></Dialog.Close>
          <div className="listen-gate-visual" aria-hidden="true">
            <span className="listen-gate-ring" />
            <span className="listen-gate-ring listen-gate-ring-two" />
            <span className="listen-gate-icon"><Headphones size={26} /></span>
            <span className="listen-gate-lock"><LockKeyhole size={13} /></span>
          </div>
          <Dialog.Title className="ui-dialog-title">{t.listenGate.title}</Dialog.Title>
          <Dialog.Description id="listen-gate-description" className="ui-dialog-description">
            {request?.title
              ? (() => { const [before, after] = t.listenGate.bodyWithTitle.split("{title}"); return <>{before}<strong dir="auto">{request.title}</strong>{after}</>; })()
              : t.listenGate.body}
          </Dialog.Description>
          <ul className="listen-gate-perks">
            <li><ContextIcon size={15} aria-hidden="true" /> {t.listenGate.perkLyrics}</li>
            <li><ListMusic size={15} aria-hidden="true" /> {t.listenGate.perkQueue}</li>
            <li><Headphones size={15} aria-hidden="true" /> {t.listenGate.perkLibrary}</li>
          </ul>
          <div className="ui-dialog-actions listen-gate-actions">
            <Link className="ui-btn ui-btn-secondary" href="/register" onClick={() => setOpen(false)}>{t.common.createAccount}</Link>
            <Link className="ui-btn" href={`/login?${query}`} onClick={() => setOpen(false)}>{t.common.signIn}</Link>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
