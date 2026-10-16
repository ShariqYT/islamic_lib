"use client";

import * as AlertDialog from "@radix-ui/react-alert-dialog";
import { CircleHelp, ShieldAlert, TriangleAlert } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";

export type ConfirmTone = "danger" | "warning" | "default";

export type ConfirmOptions = {
  title: string;
  description?: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: ConfirmTone;
};

type ConfirmRequest = { id: number; options: ConfirmOptions; resolve: (confirmed: boolean) => void };

const eventName = "nasheedlibrary:confirm";
let requestCounter = 0;

/**
 * Opens the shared Radix alert dialog and resolves with the listener's decision.
 * Replaces `window.confirm` everywhere in the application.
 */
export function confirmAction(options: ConfirmOptions): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  return new Promise((resolve) => {
    window.dispatchEvent(new CustomEvent<ConfirmRequest>(eventName, { detail: { id: ++requestCounter, options, resolve } }));
  });
}

export function ConfirmDialogHost() {
  const [request, setRequest] = useState<ConfirmRequest | null>(null);
  const [open, setOpen] = useState(false);
  const activeRequest = useRef<ConfirmRequest | null>(null);
  const returnFocus = useRef<HTMLElement | null>(null);

  useEffect(() => {
    function receive(event: Event) {
      const detail = (event as CustomEvent<ConfirmRequest>).detail;
      if (!detail) return;
      activeRequest.current?.resolve(false);
      activeRequest.current = detail;
      returnFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      setRequest(detail);
      setOpen(true);
    }
    window.addEventListener(eventName, receive);
    return () => {
      window.removeEventListener(eventName, receive);
      activeRequest.current?.resolve(false);
      activeRequest.current = null;
    };
  }, []);

  function settle(confirmed: boolean) {
    activeRequest.current?.resolve(confirmed);
    activeRequest.current = null;
    setOpen(false);
  }

  const tone = request?.options.tone ?? "default";
  const Icon = tone === "danger" ? ShieldAlert : tone === "warning" ? TriangleAlert : CircleHelp;

  return (
    <AlertDialog.Root open={open} onOpenChange={(next) => { if (!next) settle(false); }}>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className="ui-dialog-overlay" />
        <AlertDialog.Content
          className="ui-dialog"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            if (returnFocus.current?.isConnected) returnFocus.current.focus();
          }}
        >
          <span className="ui-dialog-icon" data-tone={tone} aria-hidden="true"><Icon size={22} /></span>
          <AlertDialog.Title className="ui-dialog-title">{request?.options.title ?? "Are you sure?"}</AlertDialog.Title>
          {request?.options.description
            ? <AlertDialog.Description className="ui-dialog-description">{request.options.description}</AlertDialog.Description>
            : <AlertDialog.Description className="visually-hidden">Confirm or cancel this action.</AlertDialog.Description>}
          <div className="ui-dialog-actions">
            <AlertDialog.Cancel className="ui-btn ui-btn-secondary">{request?.options.cancelLabel ?? "Cancel"}</AlertDialog.Cancel>
            <AlertDialog.Action
              className={`ui-btn ${tone === "danger" ? "ui-btn-danger" : ""}`}
              onClick={(event) => { event.preventDefault(); settle(true); }}
            >
              {request?.options.confirmLabel ?? "Confirm"}
            </AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
