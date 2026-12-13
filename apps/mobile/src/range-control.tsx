import type { CSSProperties, InputHTMLAttributes } from 'react';

type Props = Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'min' | 'max'> & { value: number; min: number; max: number };
/** Native range semantics with an accurately filled themed track. */
export function RangeControl({ value, min, max, style, ...props }: Props) {
  const percent = max > min ? Math.max(0, Math.min(100, (value - min) / (max - min) * 100)) : 0;
  return <input {...props} type="range" min={min} max={max} value={value} style={{ ...style, '--range-progress': `${percent}%` } as CSSProperties}/>;
}
