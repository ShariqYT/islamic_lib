"use client";

import { useState, type ReactNode } from "react";
import { useI18n } from "@/app/ui/i18n";
import { fill } from "@/lib/i18n/fill";
import * as Dialog from "@radix-ui/react-dialog";
import { Copy, HandHeart, X } from "lucide-react";
import { showToast } from "@/app/ui/toast-viewport";

export function CopyUpiButton({ upiId }: { upiId: string }) {
  async function copy() {
    try {
      await navigator.clipboard.writeText(upiId);
      showToast("UPI ID copied", "success", { description: upiId });
    } catch {
      showToast("Copying is unavailable in this browser.", "error", { description: upiId });
    }
  }
  return <button className="ui-btn ui-btn-secondary ui-btn-sm" type="button" onClick={() => void copy()}><Copy size={14} aria-hidden="true" /> Copy UPI ID</button>;
}

/** "Support the creator" on a recording page; the jar itself is rendered on the server and passed in. */
export function SupportCreatorButton({ name, children }: { name: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const { t } = useI18n();
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button className="ui-btn ui-btn-secondary ui-btn-lg support-creator-button" type="button"><HandHeart size={16} aria-hidden="true" /> {fill(t.track.support, { name })}</button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="ui-dialog-overlay" />
        <Dialog.Content className="ui-dialog support-dialog" aria-describedby={undefined}>
          <Dialog.Title className="visually-hidden">Support {name}</Dialog.Title>
          <Dialog.Close asChild><button className="ui-icon-btn support-dialog-close" type="button" aria-label="Close"><X size={16} aria-hidden="true" /></button></Dialog.Close>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
