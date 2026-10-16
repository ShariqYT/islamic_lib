"use client";
import * as RadioPrimitive from "@radix-ui/react-radio-group";
import { useHydrated } from "@/app/ui/use-hydrated";
import type { ComponentProps } from "react";
export function RadioGroup(props: ComponentProps<typeof RadioPrimitive.Root>) { return <RadioPrimitive.Root {...props} />; }
export function RadioItem(props: ComponentProps<typeof RadioPrimitive.Item>) { const hydrated = useHydrated(); return <RadioPrimitive.Item {...props} disabled={!hydrated || props.disabled} />; }
