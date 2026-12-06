import * as React from "react";
import { cn } from "@/lib/utils";

/** shadcn-style textarea — native element with full custom styling (no default UA chrome). */
const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea ref={ref} className={cn("app-textarea", className)} {...props} />
  ),
);
Textarea.displayName = "Textarea";
export { Textarea };
