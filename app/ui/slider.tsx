"use client";
import { useHydrated } from "@/app/ui/use-hydrated";
import * as SliderPrimitive from "@radix-ui/react-slider";

type SliderProps = {
  label: string; value: number; min?: number; max: number; step?: number;
  valueText?: string; disabled?: boolean; className?: string;
  onValueChange: (value: number) => void;
};
export function Slider({ label, value, min = 0, max, step = 1, valueText, disabled, className = "", onValueChange }: SliderProps) {
  const hydrated = useHydrated();
  return <SliderPrimitive.Root className={`ui-slider ${className}`} min={min} max={max} step={step} value={[value]} disabled={!hydrated || disabled} onValueChange={([next]) => onValueChange(next)}>
    <SliderPrimitive.Track className="ui-slider-track"><SliderPrimitive.Range className="ui-slider-fill" /></SliderPrimitive.Track>
    <SliderPrimitive.Thumb className="ui-slider-thumb" aria-label={label} aria-valuetext={valueText} />
  </SliderPrimitive.Root>;
}
