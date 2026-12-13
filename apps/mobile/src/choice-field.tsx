import { useRef, useState } from 'react';
import { Check, ChevronDown, X } from 'lucide-react';
import { useDialogFocus } from './use-dialog-focus';

export type ChoiceOption = { value: string; label: string };
/** A touch-friendly picker with a keyboard- and screen-reader-accessible dialog. */
export function ChoiceField({ label, value, options, onChange }: { label: string; value: string; options: ChoiceOption[]; onChange: (value: string) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLElement>(null);
  useDialogFocus(open, ref);
  return <div className="choice-field"><span className="choice-label">{label}</span><button type="button" className="choice-trigger" aria-label={`${label}: ${options.find((option) => option.value === value)?.label ?? value}`} aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}><span>{options.find((option) => option.value === value)?.label ?? value}</span><ChevronDown size={18}/></button>{open && <div className="choice-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setOpen(false); }}><section ref={ref} className="choice-dialog" role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} onKeyDown={(event) => { if (event.key === 'Escape') { event.stopPropagation(); setOpen(false); } }}><header><strong>{label}</strong><button type="button" className="icon-button" aria-label="Close" onClick={() => setOpen(false)}><X size={18}/></button></header><div className="choice-options" role="radiogroup" aria-label={label}>{options.map((option) => <button type="button" role="radio" aria-checked={option.value === value} className={option.value === value ? 'selected' : ''} key={option.value} onClick={() => { onChange(option.value); setOpen(false); }}><span>{option.label}</span>{option.value === value && <Check size={18}/>}</button>)}</div></section></div>}</div>;
}
