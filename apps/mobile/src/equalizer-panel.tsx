import { AnimatedNumber } from './animated-number';
import { RangeControl } from './range-control';
import { Power, RotateCcw } from 'lucide-react';
import { equalizerBands, equalizerPresets, type PlayerPreferences } from './player-preferences';
import { LocalizedTree, useMobileLanguage } from './mobile-i18n';

type Props = { settings: PlayerPreferences; onChange: (next: PlayerPreferences) => void; disabled?: boolean; note?: string };

export function EqualizerPanel({ settings, onChange, disabled = false, note }: Props) {
  const applyPreset = (name: string, bands: number[]) => onChange({ ...settings, equalizerPreset: name, equalizer: [...bands] });
  return <LocalizedTree language={useMobileLanguage()}><section className={`equalizer-panel${settings.equalizerEnabled ? '' : ' is-bypassed'}`} aria-label="Five-band equalizer">
    <header className="tool-panel-head"><div><p className="eyebrow">FIVE-BAND EQUALIZER</p><strong>Shape the sound</strong><small>{note || 'Five bands · −12 to +12 dB'}</small></div>
      <button className={`tool-toggle${settings.equalizerEnabled ? ' active' : ''}`} type="button" disabled={disabled} aria-pressed={settings.equalizerEnabled} onClick={() => onChange({ ...settings, equalizerEnabled: !settings.equalizerEnabled })} aria-label={settings.equalizerEnabled ? 'Bypass equalizer' : 'Enable equalizer'}><Power size={17}/><span>{settings.equalizerEnabled ? 'On' : 'Off'}</span></button>
    </header>
    <div className="eq-presets" role="group" aria-label="Equalizer presets">
      {equalizerPresets.map((preset) => <button type="button" key={preset.name} className="eq-preset" aria-pressed={settings.equalizerPreset === preset.name} title={preset.detail} disabled={disabled} onClick={() => applyPreset(preset.name, preset.bands)}>{preset.name}</button>)}
    </div>
    <div className="eq-bands">
      {equalizerBands.map((band, index) => <label className="eq-band" key={band}><span><strong>{band.replace(' Hz', '').replace(' kHz', 'k')}</strong><output><AnimatedNumber value={settings.equalizer[index] ?? 0} display={`${(settings.equalizer[index] ?? 0) > 0 ? '+' : ''}${settings.equalizer[index] ?? 0}`}/> dB</output></span><RangeControl min={-12} max={12} step={1} value={settings.equalizer[index] ?? 0} disabled={disabled || !settings.equalizerEnabled} aria-label={`${band} gain`} onChange={(event) => { const next = [...settings.equalizer]; next[index] = Number(event.target.value); onChange({ ...settings, equalizerPreset: 'Custom', equalizer: next }); }}/></label>)}
    </div>
    <button className="eq-reset" type="button" disabled={disabled} onClick={() => applyPreset('Flat', [0, 0, 0, 0, 0])}><RotateCcw size={15}/> Reset to flat</button>
    {disabled && <p className="footnote">The EQ is unavailable while audio is routed to a Cast device.</p>}
  </section></LocalizedTree>;
}
