import { ChoiceField } from './choice-field';
import { useEffect, useState } from 'react';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import { dhikrPresets } from '../../desktop/src/services/worship';
import { LocalizedTree, useMobileLanguage } from './mobile-i18n';
const KEY = 'islamiclib-mobile-dhikr-v1';
const targets = [33, 99, 100, 500, 1000];
type DhikrState = { presetId: string; target: number; counts: Record<string, number> };
export function readDhikr(): DhikrState {
  const defaults = { presetId: dhikrPresets[0]!.id, target: 33, counts: {} };
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    if (!value || typeof value !== 'object') return defaults;
    const data = value as Partial<DhikrState>;
    const counts: Record<string, number> = {};
    if (data.counts && typeof data.counts === 'object') for (const preset of dhikrPresets) {
      const count = data.counts[preset.id];
      if (Number.isSafeInteger(count) && count! >= 0 && count! <= 1_000_000) counts[preset.id] = count!;
    }
    return { presetId: dhikrPresets.some((p) => p.id === data.presetId) ? data.presetId! : defaults.presetId, target: targets.includes(data.target!) ? data.target! : defaults.target, counts };
  } catch { return defaults; }
}
export function saveDhikr(value: DhikrState): boolean { try { localStorage.setItem(KEY, JSON.stringify(value)); return true; } catch { return false; } }
export function DhikrCounter() {
  const [state, setState] = useState(readDhikr);
  const [saveError, setSaveError] = useState(false);
  useEffect(() => { setSaveError(!saveDhikr(state)); }, [state]);
  const preset = dhikrPresets.find((item) => item.id === state.presetId) ?? dhikrPresets[0]!;
  const count = state.counts[preset.id] ?? 0;
  const updateCount = (next: number) => setState((old) => ({ ...old, counts: { ...old.counts, [preset.id]: Math.min(1_000_000, Math.max(0, next)) } }));
  return <LocalizedTree language={useMobileLanguage()}><section className="dhikr-mobile" aria-label="Dhikr counter"><ChoiceField label="Remembrance" value={preset.id} options={dhikrPresets.map((item) => ({ value: item.id, label: item.transliteration }))} onChange={(value) => { const selected = dhikrPresets.find((item) => item.id === value); if (selected) setState((old) => ({ ...old, presetId: selected.id, target: selected.target })); }}/><ChoiceField label="Target" value={String(state.target)} options={targets.map((target) => ({ value: String(target), label: String(target) }))} onChange={(value) => setState((old) => ({ ...old, target: Number(value) }))}/><p className="arabic" lang="ar" dir="rtl">{preset.arabic}</p><strong>{preset.transliteration}</strong><p className="footnote">{preset.meaning}</p><div className="counter"><div><p className="eyebrow">DHIKR COUNTER</p><strong>{count}</strong><span>of {state.target} · {Math.floor(count / state.target)} rounds</span></div><div className="counter-actions"><button aria-label="Decrease dhikr count" disabled={count === 0} onClick={() => updateCount(count - 1)}><Minus/></button><button className="count" aria-label="Increase dhikr count" onClick={() => updateCount(count + 1)}><Plus/></button></div></div><progress max={state.target} value={Math.min(count, state.target)} aria-label="Progress toward target"/><button className="text-button dhikr-reset" onClick={() => updateCount(0)}><RotateCcw size={16}/> Reset counter</button>{saveError && <p role="alert">Could not save dhikr counts on this device.</p>}</section></LocalizedTree>;
}
