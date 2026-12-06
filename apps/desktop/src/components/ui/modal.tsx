import { useEffect, type ReactNode } from "react";
import { X } from "lucide-react";

/**
 * Shared application modal — centered, frosted, Apple-grade entrance.
 * Escape and backdrop-press close it; the close button is autofocused so
 * keyboard users always land on a safe exit.
 */
export function Modal({
  title,
  icon,
  onClose,
  children,
  width = 560,
  label,
}: {
  title: string;
  icon?: ReactNode;
  onClose: () => void;
  children: ReactNode;
  width?: number;
  /** Accessible label when it differs from the visible title. */
  label?: string;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  return (
    <div className="app-modal-backdrop" onPointerDown={onClose}>
      <div
        className="app-modal"
        role="dialog"
        aria-modal="true"
        aria-label={label ?? title}
        style={{ width: `min(${width}px, calc(100vw - 32px))` }}
        onPointerDown={(e) => e.stopPropagation()}
      >
        <div className="app-modal-head">
          {icon ? <span className="app-modal-icon" aria-hidden>{icon}</span> : null}
          <h2>{title}</h2>
          <button
            className="icon-btn app-modal-close"
            onClick={onClose}
            aria-label="Close dialog"
            autoFocus
          >
            <X size={16} />
          </button>
        </div>
        <div className="app-modal-body">{children}</div>
      </div>
    </div>
  );
}
