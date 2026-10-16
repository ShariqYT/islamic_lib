"use client";
import * as CheckboxPrimitive from "@radix-ui/react-checkbox";
import { useHydrated } from "@/app/ui/use-hydrated";
import { Check } from "lucide-react";
import { useId, type ComponentProps, type ReactNode } from "react";

type CheckboxProps = Omit<ComponentProps<typeof CheckboxPrimitive.Root>, "onCheckedChange"> & {
  onCheckedChange?: (checked: boolean) => void;
};
/** Preserves Radix's native form participation (name, required, disabled and reset). */
export function Checkbox({ className = "", onCheckedChange, ...props }: CheckboxProps) {
  const hydrated = useHydrated();
  return <CheckboxPrimitive.Root className={`ui-check-control ${className}`} onCheckedChange={onCheckedChange ? (value) => onCheckedChange(value === true) : undefined} {...props} disabled={!hydrated || props.disabled}>
    <CheckboxPrimitive.Indicator className="ui-checkbox-indicator"><Check size={14} strokeWidth={2.5} /></CheckboxPrimitive.Indicator>
  </CheckboxPrimitive.Root>;
}
export function CheckboxField({ checked, onCheckedChange, children }: { checked: boolean; onCheckedChange: (checked: boolean) => void; children: ReactNode }) {
  const id = useId();
  return <div className="ui-checkbox-field" data-checked={checked}>
    <Checkbox id={id} checked={checked} onCheckedChange={onCheckedChange} />
    <label htmlFor={id}>{children}</label>
  </div>;
}
