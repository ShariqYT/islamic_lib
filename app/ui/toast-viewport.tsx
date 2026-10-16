"use client";

import { useSyncExternalStore } from "react";
import { Toaster, toast } from "sonner";
import { CircleAlert, CircleCheck, Info, LoaderCircle, TriangleAlert, X } from "lucide-react";

export type ToastTone = "success" | "error" | "info" | "warning";

export type ToastOptions = {
  description?: string;
  duration?: number;
  action?: { label: string; onClick: () => void };
};

/**
 * Shows an application toast. The signature stays compatible with the original helper,
 * while the presentation is handled by Sonner for smooth stacking and swipe-to-dismiss.
 */
/** Clears visible toasts, for example when a full-screen surface opens over them. */
export function dismissToasts() {
  if (typeof window !== "undefined") toast.dismiss();
}

export function showToast(message: string, tone: ToastTone = "success", options: ToastOptions = {}) {
  if (typeof window === "undefined") return;
  const show = tone === "error" ? toast.error : tone === "info" ? toast.info : tone === "warning" ? toast.warning : toast.success;
  show(message, {
    description: options.description,
    duration: options.duration ?? (tone === "error" ? 6500 : 4200),
    action: options.action ? { label: options.action.label, onClick: options.action.onClick } : undefined,
    // The full-screen now-playing sheet keeps its controls at the bottom, so its toasts drop in from the top.
    position: document.querySelector(".np-sheet") ? "top-center" : undefined,
  });
}

function subscribeTheme(listener: () => void) {
  const observer = new MutationObserver(listener);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

function getTheme(): "light" | "dark" {
  return document.documentElement.dataset.theme === "dark" ? "dark" : "light";
}

export function ToastViewport() {
  const theme = useSyncExternalStore(subscribeTheme, getTheme, () => "light" as const);
  return (
    <Toaster
      theme={theme}
      position="bottom-right"
      closeButton
      visibleToasts={4}
      gap={10}
      offset={{ bottom: 112, right: 18 }}
      mobileOffset={{ bottom: 128, left: 10, right: 10 }}
      containerAriaLabel="Notifications"
      icons={{
        success: <CircleCheck size={17} strokeWidth={2.2} />,
        error: <CircleAlert size={17} strokeWidth={2.2} />,
        info: <Info size={17} strokeWidth={2.2} />,
        warning: <TriangleAlert size={17} strokeWidth={2.2} />,
        loading: <LoaderCircle size={17} className="ui-spinner" />,
        close: <X size={15} />,
      }}
      toastOptions={{
        classNames: {
          toast: "nl-toast",
          title: "nl-toast-title",
          description: "nl-toast-description",
          icon: "nl-toast-icon",
          closeButton: "nl-toast-close",
          actionButton: "nl-toast-action",
          success: "nl-toast-success",
          error: "nl-toast-error",
          info: "nl-toast-info",
          warning: "nl-toast-warning",
        },
      }}
    />
  );
}
