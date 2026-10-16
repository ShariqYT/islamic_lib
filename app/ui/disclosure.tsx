"use client";

import * as Collapsible from "@radix-ui/react-collapsible";
import type { ComponentProps } from "react";
import { useHydrated } from "@/app/ui/use-hydrated";

/** Themed, keyboard-accessible disclosure. Use defaultOpen for initially open forms. */
export function Disclosure({ className = "", ...props }: ComponentProps<typeof Collapsible.Root>) {
  const hydrated = useHydrated();
  return <Collapsible.Root data-hydrated={hydrated} className={`ui-disclosure ${className}`} {...props} />;
}
export function DisclosureTrigger({ className = "", ...props }: ComponentProps<typeof Collapsible.Trigger>) {
  const hydrated = useHydrated();
  return <Collapsible.Trigger className={`ui-disclosure-trigger ${className}`} {...props} {...(!hydrated ? { disabled: true } : {})} />;
}
export function DisclosureContent({ className = "", ...props }: ComponentProps<typeof Collapsible.Content>) {
  return <Collapsible.Content className={`ui-disclosure-content ${className}`} data-motion="reveal" {...props} />;
}
