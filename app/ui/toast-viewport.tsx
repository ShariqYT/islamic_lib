"use client";

import { useEffect, useState } from "react";
import { CircleAlert, CircleCheck, Info, X } from "lucide-react";

export type ToastTone = "success" | "error" | "info";
type ToastItem = { id: number; message: string; tone: ToastTone };
const eventName = "nasheedlibrary:toast";

export function showToast(message: string, tone: ToastTone = "success") {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(eventName, { detail: { message, tone } }));
}

export function ToastViewport() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    let nextId = 0;
    const timers = new Map<number, number>();
    function receive(event: Event) {
      const detail = (event as CustomEvent<{ message?: string; tone?: ToastTone }>).detail;
      if (!detail?.message) return;
      const id = ++nextId;
      const toast = { id, message: detail.message, tone: detail.tone ?? "success" };
      setToasts((current) => [...current.slice(-2), toast]);
      timers.set(id, window.setTimeout(() => dismiss(id), toast.tone === "error" ? 6500 : 4200));
    }
    function dismiss(id: number) {
      const timer = timers.get(id);
      if (timer) window.clearTimeout(timer);
      timers.delete(id);
      setToasts((current) => current.filter((toast) => toast.id !== id));
    }
    window.addEventListener(eventName, receive);
    return () => {
      window.removeEventListener(eventName, receive);
      for (const timer of timers.values()) window.clearTimeout(timer);
    };
  }, []);

  return <div className="toast-viewport" aria-label="Notifications" aria-live="polite">
    {toasts.map((toast) => <div className={`app-toast toast-${toast.tone}`} role={toast.tone === "error" ? "alert" : "status"} key={toast.id}>
      <span className="toast-icon" aria-hidden="true">{toast.tone === "success" ? <CircleCheck size={19} /> : toast.tone === "error" ? <CircleAlert size={19} /> : <Info size={19} />}</span>
      <p>{toast.message}</p>
      <button type="button" aria-label="Dismiss notification" onClick={() => setToasts((current) => current.filter((item) => item.id !== toast.id))}><X size={16} aria-hidden="true" /></button>
    </div>)}
  </div>;
}
