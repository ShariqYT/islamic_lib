"use client";
import * as SelectPrimitive from "@radix-ui/react-select";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * shadcn-style select built on Radix UI primitives — fully custom rendering,
 * no native <select> anywhere. Use <Select> for simple value/onChange lists.
 */
export function Select({
  value,
  onValueChange,
  options,
  placeholder = "Choose…",
  className,
  ariaLabel,
  disabled,
  compact = false,
}: {
  value: string;
  onValueChange: (value: string) => void;
  options: string[] | { value: string; label: string }[];
  placeholder?: string;
  className?: string;
  ariaLabel?: string;
  disabled?: boolean;
  /** Small trigger for toolbars (min-width 0, tighter padding). */
  compact?: boolean;
}) {
  const items = options.map((o) =>
    typeof o === "string" ? { value: o, label: o } : o,
  );
  return (
    <SelectPrimitive.Root value={value} onValueChange={onValueChange} disabled={disabled}>
      <SelectPrimitive.Trigger className={cn("app-select", compact && "app-select-compact", className)} aria-label={ariaLabel ?? placeholder}>
        <SelectPrimitive.Value placeholder={placeholder} />
        <SelectPrimitive.Icon asChild>
          <ChevronDown size={14} className="app-select-chevron" />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          className="app-select-content"
          position="popper"
          sideOffset={6}
          collisionPadding={12}
        >
          <SelectPrimitive.Viewport className="app-select-viewport">
            {items.map((item) => (
              <SelectPrimitive.Item key={item.value} value={item.value} className="app-select-item">
                <span className="app-select-item-label">
                  <SelectPrimitive.ItemText>{item.label}</SelectPrimitive.ItemText>
                </span>
                <SelectPrimitive.ItemIndicator className="app-select-item-check">
                  <Check size={14} />
                </SelectPrimitive.ItemIndicator>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}
