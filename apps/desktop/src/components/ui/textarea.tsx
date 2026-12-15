import * as React from "react";
import { cn } from "@/lib/utils";

/** shadcn-style textarea — native element with full custom styling (no default UA chrome). */
const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, rows = 5, ...props }, ref) => (
    <textarea ref={ref} className={cn("app-textarea", className)} {...props} rows={Math.max(5, Math.min(10, rows))} />
  ),
);
Textarea.displayName = "Textarea";
export { Textarea };
