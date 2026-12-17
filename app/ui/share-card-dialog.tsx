"use client";

import Image from "next/image";
import { useEffect, useState, type RefObject } from "react";
import { useOriginDialog } from "@/app/ui/use-origin-dialog";
import * as Dialog from "@radix-ui/react-dialog";
import { Download, ImageIcon, Link2, LoaderCircle, Share2, X } from "lucide-react";
import { renderShareCard, type ShareCardInput } from "@/lib/share/share-card";
import { showToast } from "@/app/ui/toast-viewport";

export type ShareRequest = { title: string; text?: string; path: string; card: Omit<ShareCardInput, "url">; filename: string };

/**
 * Share a link (with its preview image) or a ready-made picture card. The card is drawn on this device;
 * on phones it can go straight to WhatsApp, Instagram and other apps through the system share sheet.
 */
export function ShareCardDialog({ request, onClose, origin }: { request: ShareRequest | null; onClose: () => void; origin?: RefObject<HTMLElement | null> }) {
  const motion = useOriginDialog(onClose, origin);
  const [image, setImage] = useState<{ key: string; url: string; blob: Blob } | null>(null);
  const [error, setError] = useState<{ key: string; message: string } | null>(null);
  const key = request ? `${request.path}|${request.card.reference}|${request.card.primary?.text ?? ""}|${request.card.secondary ?? ""}|${request.card.artworkUrl ?? ""}` : "";

  useEffect(() => {
    if (!request) return;
    let cancelled = false;
    let objectUrl = "";
    const url = new URL(request.path, window.location.origin).toString();
    renderShareCard({ ...request.card, url })
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setImage({ key, url: objectUrl, blob });
      })
      .catch((renderError: unknown) => { if (!cancelled) setError({ key, message: renderError instanceof Error ? renderError.message : "The image could not be created." }); });
    return () => { cancelled = true; if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [key, request]);

  const current = image?.key === key ? image : null;
  const failure = error?.key === key ? error.message : "";
  const link = request && typeof window !== "undefined" ? new URL(request.path, window.location.origin).toString() : "";

  async function shareLink() {
    if (!request) return;
    try {
      if (navigator.share) {
        await navigator.share({ title: request.title, text: request.text, url: link });
        return;
      }
      await navigator.clipboard.writeText(link);
      showToast("Link copied", "success", { description: link });
    } catch (shareError) {
      if (shareError instanceof DOMException && shareError.name === "AbortError") return;
      showToast("Couldn't share right now", "error");
    }
  }

  async function shareImage() {
    if (!request || !current) return;
    const file = new File([current.blob], request.filename, { type: "image/png" });
    try {
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: request.title, text: `${request.text ?? request.title} ${link}`.trim() });
        return;
      }
      download();
    } catch (shareError) {
      if (shareError instanceof DOMException && shareError.name === "AbortError") return;
      download();
    }
  }

  function download() {
    if (!request || !current) return;
    const anchor = document.createElement("a");
    anchor.href = current.url;
    anchor.download = request.filename;
    anchor.click();
    showToast("Image saved", "success", { description: request.filename });
  }

  return (
    <Dialog.Root open={request !== null} onOpenChange={(open) => { if (!open) motion.close(); }}>
      <Dialog.Portal>
        <Dialog.Overlay className="ui-dialog-overlay" />
        <Dialog.Content ref={motion.mount} className="ui-dialog share-card-dialog origin-dialog">
          <header className="share-card-head">
            <span className="ui-dialog-icon" aria-hidden="true"><ImageIcon size={20} /></span>
            <div>
              <Dialog.Title className="ui-dialog-title">Share</Dialog.Title>
              <Dialog.Description className="ui-dialog-description">{request?.title}</Dialog.Description>
            </div>
            <Dialog.Close asChild><button className="ui-icon-btn" type="button" aria-label="Close"><X size={16} aria-hidden="true" /></button></Dialog.Close>
          </header>
          <div className="share-card-preview" aria-busy={!current && !failure}>
            {current ? <Image src={current.url} alt={`Share card: ${request?.card.reference ?? ""}`} width={1080} height={1350} unoptimized />
              : failure ? <p role="alert">{failure}</p>
                : <span className="share-card-loading"><LoaderCircle className="ui-spinner" size={20} aria-hidden="true" /> Drawing your card…</span>}
          </div>
          <div className="share-card-actions">
            <button className="ui-btn" type="button" onClick={() => void shareImage()} disabled={!current}><Share2 size={16} aria-hidden="true" /> Share image</button>
            <button className="ui-btn ui-btn-secondary" type="button" onClick={download} disabled={!current}><Download size={16} aria-hidden="true" /> Download</button>
            <button className="ui-btn ui-btn-secondary" type="button" onClick={() => void shareLink()}><Link2 size={16} aria-hidden="true" /> Share link</button>
          </div>
          <p className="ui-hint share-card-hint">Some apps show a link preview; its appearance is controlled by the receiving app.</p>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
