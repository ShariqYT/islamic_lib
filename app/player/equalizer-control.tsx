"use client";

import { useCallback, useRef, useState } from "react";
import { morphSurface } from "@/app/ui/morph-surface";
import * as Dialog from "@radix-ui/react-dialog";
import { SlidersHorizontal, X } from "lucide-react";
import { Slider } from "@/app/ui/slider";
import { Switch } from "@/app/ui/toggle";
import { usePlayerUi } from "@/app/player/player-context";
import { EQ_BANDS, EQ_PRESETS } from "@/lib/player/equalizer";

export function EqualizerControl() {
  const { equalizer, cast } = usePlayerUi();
  const remote = cast.state !== "disconnected";
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const surface = useRef<HTMLDivElement>(null);
  const mount = useCallback((node: HTMLDivElement | null) => { surface.current = node; if (node) morphSurface("equalizer", trigger.current, node); }, []);
  return <Dialog.Root open={open} onOpenChange={(next) => { if (!next) morphSurface("equalizer", trigger.current, surface.current, true); setOpen(next); }}>
    <Dialog.Trigger asChild><button ref={trigger} className="np-icon-button" type="button" aria-label="Equalizer" title="Equalizer" data-active={equalizer.active ? "true" : undefined}><SlidersHorizontal size={17} aria-hidden="true" /></button></Dialog.Trigger>
    <Dialog.Portal><Dialog.Overlay className="ui-dialog-overlay np-equalizer-overlay" /><Dialog.Content ref={mount} className="ui-dialog np-equalizer-dialog">
      <div className="np-equalizer-heading"><div><Dialog.Title className="ui-dialog-title">Equalizer</Dialog.Title><Dialog.Description className="ui-dialog-description">Five bands for local playback. Re-enable after changing recordings; your settings stay in this session.</Dialog.Description></div><Dialog.Close className="np-equalizer-close" aria-label="Close equalizer"><X size={18} aria-hidden="true" /></Dialog.Close></div>
      <div className="np-equalizer-power"><span>{equalizer.active ? "Equalizer on" : "Equalizer off"}</span><Switch className="ui-switch" aria-label="Equalizer enabled" checked={equalizer.active} disabled={equalizer.pending || (remote && !equalizer.active)} onCheckedChange={(checked) => checked ? void equalizer.enable() : equalizer.disable()}><span className="ui-switch-thumb" /></Switch></div>
      {remote && <p className="np-equalizer-status" role="status">Equalizer settings apply to local playback, not remote speakers.</p>}
      {equalizer.pending && <p className="np-equalizer-status" role="status">Checking audio compatibility…</p>}
      {equalizer.error && <p className="np-equalizer-status" role="status">{equalizer.error}</p>}
      <div className="np-equalizer-presets" role="group" aria-label="Equalizer presets">{EQ_PRESETS.map((preset) => <button key={preset.name} type="button" className="np-equalizer-preset" aria-pressed={equalizer.preset === preset.name} onClick={() => equalizer.choosePreset(preset.name)}>{preset.name}</button>)}</div>
      <div className="np-equalizer-bands">{EQ_BANDS.map((label, index) => <div className="np-equalizer-band" key={label}><div><strong>{label}</strong><span>{equalizer.bands[index] > 0 ? "+" : ""}{equalizer.bands[index]} dB</span></div><Slider label={`${label} gain in decibels`} min={-12} max={12} value={equalizer.bands[index]} step={1} valueText={`${equalizer.bands[index]} decibels`} onValueChange={(value) => equalizer.setBand(index, value)} /></div>)}</div>
      <div className="np-equalizer-footer"><span>{equalizer.preset === "Custom" ? "Custom settings" : `${equalizer.preset} preset`}</span><button type="button" className="ui-btn ui-btn-secondary ui-btn-sm" onClick={() => equalizer.choosePreset("Flat")}>Reset to flat</button></div>
    </Dialog.Content></Dialog.Portal>
  </Dialog.Root>;
}
