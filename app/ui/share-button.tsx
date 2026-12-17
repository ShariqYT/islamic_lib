"use client";

import { useState } from "react";
import { useI18n } from "@/app/ui/i18n";
import { Share2 } from "lucide-react";
import { ShareCardDialog, type ShareRequest } from "@/app/ui/share-card-dialog";

/** A "Share" button that opens the link + picture-card dialog for `request`. */
export function ShareButton({ request, label, className = "ui-btn ui-btn-secondary ui-btn-lg", iconOnly = false }: {
  request: ShareRequest;
  label?: string;
  className?: string;
  iconOnly?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const { t } = useI18n();
  const text = label ?? t.common.share;
  return (
    <>
      <button className={className} type="button" onClick={() => setOpen(true)} aria-label={iconOnly ? text : undefined} title={iconOnly ? text : undefined}>
        <Share2 size={16} aria-hidden="true" />{iconOnly ? null : <> {text}</>}
      </button>
      <ShareCardDialog request={open ? request : null} onClose={() => setOpen(false)} />
    </>
  );
}

/** Script of a piece of text, for choosing the share-card font. */
export function scriptOf(text: string, language?: string): "arabic" | "urdu" | "latin" {
  if (!/[\u0600-\u06FF\u0750-\u077F\uFB50-\uFDFF\uFE70-\uFEFF]/u.test(text)) return "latin";
  return /^(?:urdu|ur)(?:-|$)/i.test(language ?? "") ? "urdu" : "arabic";
}
