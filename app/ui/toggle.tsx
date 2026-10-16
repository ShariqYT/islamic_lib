"use client";
import * as TogglePrimitive from "@radix-ui/react-toggle";
import * as SwitchPrimitive from "@radix-ui/react-switch";
import type { ComponentProps } from "react";
import { useHydrated } from "@/app/ui/use-hydrated";

/** Preserve the caller's theme classes while Radix owns pressed/disabled semantics. */
export function Toggle(props: ComponentProps<typeof TogglePrimitive.Root>) { const hydrated = useHydrated(); return <TogglePrimitive.Root data-hydrated={hydrated} {...props} disabled={!hydrated || props.disabled} />; }
export function Switch(props: ComponentProps<typeof SwitchPrimitive.Root>) { const hydrated = useHydrated(); return <SwitchPrimitive.Root {...props} disabled={!hydrated || props.disabled} />; }
