import { AnimatedNumber } from './animated-number';
import { useState } from 'react';
import { RangeControl } from './range-control';
import { useMonitorRefreshRate } from '../../desktop/src/lib/refreshRate';
import { fpsOptionsForDisplay, effectiveVisualizerFps } from './player-preferences';
import { ChoiceField } from './choice-field';
import { BatteryCharging, Check, Gauge, Monitor, Moon, Sun, Zap, Palette, AudioLines, UserRound, MoonStar, Library, ChevronDown, Info, Shuffle, Repeat2, ArrowRight, BellRing, FolderOpen, ExternalLink, RotateCcw } from 'lucide-react';
import { themes, surfaceMaterials } from '../../desktop/src/lib/themes';
import type { AppearanceMode, PowerMode, SurfaceMaterial, ThemeId, UiLanguage } from '../../desktop/src/types';
import { EqualizerPanel } from './equalizer-panel';
import { AndroidUpdatePanel } from './android-update-panel';
import type { PlayerPreferences } from './player-preferences';
import type { MobileAppSettings } from './app-settings';
import { LocalizedTree, useMobileLanguage } from './mobile-i18n';
import { openExternalNative } from './native-player';

const accents = [...new Set(['#ff7182', '#f39c6b', '#e5c07b', '#a7d78f', '#8dd6c7', '#79c8ee', '#b8a6ff', '#fa8baf', '#6fe0c0', '#bd9aff', ...themes.map((item) => item.accent)])];
const appearances: { id: AppearanceMode; label: string; Icon: typeof Monitor }[] = [
  { id: 'system', label: 'System', Icon: Monitor }, { id: 'light', label: 'Light', Icon: Sun }, { id: 'dark', label: 'Dark', Icon: Moon },
];
const powerModes: { id: PowerMode; label: string; Icon: typeof Gauge }[] = [
  { id: 'power-saver', label: 'Power saving', Icon: BatteryCharging }, { id: 'balanced', label: 'Balanced', Icon: Gauge }, { id: 'performance', label: 'Full effects', Icon: Zap },
];

export function SettingsPanel({
  settings, theme, player, signedIn, onSettings, onTheme, onPlayer, onOpenAccount, onOpenLibrary, onReset, initialSection = 'appearance',
}: {
  settings: MobileAppSettings; theme: ThemeId; player: PlayerPreferences; signedIn: boolean; initialSection?: 'appearance' | 'about';
  onSettings: (value: MobileAppSettings) => void; onTheme: (value: ThemeId) => void;
  onPlayer: (value: PlayerPreferences) => void; onOpenAccount: () => void; onOpenLibrary: () => void; onReset: () => void;
}) {
  const displayHz = useMonitorRefreshRate();
  const [section, setSection] = useState<'appearance' | 'sound' | 'account' | 'worship' | 'library' | 'about'>(initialSection);
  const [openThemeGroups, setOpenThemeGroups] = useState({ dark: false, light: false });
  const [visitedAbout, setVisitedAbout] = useState(initialSection === 'about');
  const renderTheme = (mode: 'dark' | 'light') => <div className="settings-theme-grid">{themes.filter((item) => item.mode === mode).map((item) => <button type="button" key={item.id} className={`settings-theme${theme === item.id ? ' selected' : ''}`} aria-pressed={theme === item.id} onClick={() => onTheme(item.id)}><span className="settings-theme-swatches" style={{ background: item.swatches[0] }}><i style={{ background: item.swatches[1] }}/><b style={{ background: item.swatches[2] }}/>{theme === item.id && <Check size={14}/>}</span><strong>{item.name}</strong><small>{item.hint}</small></button>)}</div>;
  const openDeveloperWebsite = () => void openExternalNative('https://shariqmohammad.vercel.app').catch(() => { window.open('https://shariqmohammad.vercel.app', '_blank', 'noopener,noreferrer'); });

  return <LocalizedTree language={useMobileLanguage()}><div className="settings-panel">
    <nav className="settings-navigation" aria-label="Settings sections">{([['appearance', 'Appearance', Palette], ['sound', 'Playback', AudioLines], ['account', 'Account & language', UserRound], ['worship', 'Prayer alerts', MoonStar], ['library', 'Library', Library], ['about', 'About & updates', Info]] as const).map(([id, label, Icon]) => <button type="button" key={id} aria-current={section === id ? 'page' : undefined} onClick={() => { setSection(id); if (id === 'about') setVisitedAbout(true); }}><Icon size={17} aria-hidden="true"/><span>{label}</span></button>)}</nav>
    {visitedAbout && <div hidden={section !== 'about'}><AndroidUpdatePanel/></div>}

    {section === 'appearance' && <section className="settings-card"><p className="eyebrow">THE ROOM &amp; PERFORMANCE</p><h2 className="settings-section-title"><Palette size={19} aria-hidden="true"/>Appearance &amp; power</h2>
      <div className="settings-field"><strong>Power and graphics</strong><small>{settings.powerMode === 'power-saver' ? 'Turns off animations, blur, shadows, artwork backdrops and the visualizer.' : settings.powerMode === 'balanced' ? 'Limits the visualizer to 30 FPS with lighter artwork and panel effects; the visualizer uses efficient detail.' : 'Uses efficient visualizer detail and your selected frame rate with full artwork and panel effects.'}</small><div className="settings-choice-row">{powerModes.map(({ id, label, Icon }) => <button type="button" key={id} className={settings.powerMode === id ? 'selected' : ''} aria-pressed={settings.powerMode === id} onClick={() => onSettings({ ...settings, powerMode: id })}><Icon size={15}/>{label}</button>)}</div></div>
      <div className="settings-field"><strong>Interface appearance</strong><small>System follows Android’s light or dark setting.</small><div className="settings-choice-row">{appearances.map(({ id, label, Icon }) => <button type="button" key={id} className={settings.appearanceMode === id ? 'selected' : ''} aria-pressed={settings.appearanceMode === id} onClick={() => onSettings({ ...settings, appearanceMode: id })}><Icon size={15}/>{label}</button>)}</div></div>
      {(['dark', 'light'] as const).map((mode) => <div className="settings-field settings-theme-field" key={mode}><button type="button" className="settings-theme-toggle" aria-expanded={openThemeGroups[mode]} onClick={() => setOpenThemeGroups((old) => ({ ...old, [mode]: !old[mode] }))}><span><strong>{mode === 'dark' ? 'Dark atmospheres' : 'Light atmospheres'}</strong><small>{themes.find((item) => item.id === theme && item.mode === mode)?.name || `Explore ${mode} themes`}</small></span><ChevronDown size={18}/></button>{openThemeGroups[mode] && renderTheme(mode)}</div>)}
      <div className="settings-field"><strong>Accent color</strong><div className="settings-accent-grid">{accents.map((accent) => <button type="button" key={accent} aria-label={`Accent ${accent}`} aria-pressed={settings.accent === accent} className={settings.accent === accent ? 'selected' : ''} style={{ background: accent }} onClick={() => onSettings({ ...settings, accent })}>{settings.accent === accent && <Check size={15}/>}</button>)}</div></div>
      <div className="settings-field"><strong>Surface material</strong><small>Visual treatment for cards and panels.</small><div className="settings-material-grid">{surfaceMaterials.map((material) => <button type="button" key={material.id} className={settings.surfaceMaterial === material.id ? 'selected' : ''} aria-pressed={settings.surfaceMaterial === material.id} onClick={() => onSettings({ ...settings, surfaceMaterial: material.id as SurfaceMaterial })}><b>{material.name}</b><small>{material.detail}</small></button>)}</div></div>
    </section>}

    {section === 'sound' && <section className="settings-card settings-playback"><p className="eyebrow">LISTENING</p><h2 className="settings-section-title"><AudioLines size={19} aria-hidden="true"/>Sound &amp; playback</h2>
      <p className="footnote">Use your device’s volume buttons to control playback volume.</p>
      <div className="playback-options"><ChoiceField label="Playback speed" value={String(player.speed)} options={[0.25, 0.5, 0.75, 0.8, 1, 1.1, 1.25, 1.5, 1.75, 2].map((speed) => ({ value: String(speed), label: `${speed}×` }))} onChange={(value) => onPlayer({ ...player, speed: Number(value) })}/>
      <ChoiceField label="Visualizer style" value={player.visualizerMode} options={['Spectrum', 'Mirror', 'Waveform', 'Halo', 'Nebula', 'NCS'].map((mode) => ({ value: mode, label: mode }))} onChange={(value) => onPlayer({ ...player, visualizerMode: value as PlayerPreferences['visualizerMode'] })}/>
      <ChoiceField label="Visualizer frame rate" value={String(effectiveVisualizerFps(player.visualizerFps, displayHz))} options={[{ value: 'auto', label: `Auto · display refresh (${displayHz} Hz)` }, ...fpsOptionsForDisplay(displayHz)]} onChange={(value) => onPlayer({ ...player, visualizerFps: value === 'auto' ? 'auto' : Number(value) as PlayerPreferences['visualizerFps'] })}/></div>
      <div className="settings-player-modes"><button type="button" className={player.shuffle ? 'selected' : ''} aria-pressed={player.shuffle} onClick={() => onPlayer({ ...player, shuffle: !player.shuffle })}><Shuffle size={16} aria-hidden="true"/> Shuffle {player.shuffle ? 'on' : 'off'}</button><button type="button" className={player.repeatMode !== 'off' ? 'selected' : ''} aria-label={`Repeat ${player.repeatMode}. Change repeat mode`} onClick={() => onPlayer({ ...player, repeatMode: player.repeatMode === 'off' ? 'all' : player.repeatMode === 'all' ? 'one' : 'off' })}><Repeat2 size={16} aria-hidden="true"/> Repeat {player.repeatMode}</button></div>
      <EqualizerPanel settings={player} onChange={onPlayer} note="Five-band EQ · presets · saved on this device"/>
      <div className="playback-crossfade"><label className="settings-toggle"><span><strong>Crossfade</strong><small>Blend into the next queued recording.</small></span><input type="checkbox" checked={player.crossfadeEnabled} onChange={(event) => onPlayer({ ...player, crossfadeEnabled: event.target.checked })}/></label>
      {player.crossfadeEnabled && <label className="field playback-crossfade-length"><span className="playback-crossfade-caption"><strong>Crossfade length</strong><output><AnimatedNumber value={player.crossfadeSeconds}/> s</output></span><RangeControl min={1} max={12} step={1} value={player.crossfadeSeconds} onChange={(event) => onPlayer({ ...player, crossfadeSeconds: Number(event.target.value) })}/><span className="playback-range-ends"><span>1 s</span><span>12 s</span></span></label>}</div>
    </section>}

    {section === 'account' && <section className="settings-card settings-account"><p className="eyebrow">ACCOUNT &amp; LANGUAGE</p><h2 className="settings-section-title"><UserRound size={19} aria-hidden="true"/>Your IslamicLib account</h2><div className="settings-status"><span className="settings-status-icon"><UserRound size={19}/></span><span><strong>{signedIn ? 'Signed in' : 'Not signed in'}</strong><small>{signedIn ? 'Streaming, downloads and sync are available.' : 'Sign in to stream, download and sync.'}</small></span><button className="text-button" onClick={onOpenAccount}>{signedIn ? 'Manage account' : 'Sign in'}</button></div><div className="settings-detail-field"><ChoiceField label="App language" value={settings.language} options={[{value: 'en', label: 'English'}, {value: 'ur', label: 'اردو'}, {value: 'ar', label: 'العربية'}]} onChange={(value) => onSettings({ ...settings, language: value as UiLanguage })}/><p className="footnote">Urdu and Arabic use right-to-left layout. Qur’an translation has its own setting.</p></div></section>}

    {section === 'worship' && <section className="settings-card settings-worship"><p className="eyebrow">WORSHIP</p><h2 className="settings-section-title"><MoonStar size={19} aria-hidden="true"/>Prayer alerts</h2><label className="settings-toggle settings-alert-control"><span><strong>Prayer-time alerts</strong><small>Show an alert when prayer time enters while IslamicLib is open.</small></span><input type="checkbox" checked={settings.prayerAlerts} onChange={(event) => onSettings({ ...settings, prayerAlerts: event.target.checked })}/></label><div className="settings-info-note"><BellRing size={18} aria-hidden="true"/><p>Place, calculation method and Asr madhab are set in Practice. To receive reminders in the background, enable Android notifications in the Reminders section.</p></div></section>}

    {section === 'library' && <section className="settings-card settings-library"><p className="eyebrow">PRIVATE BY DESIGN</p><h2 className="settings-section-title"><Library size={19} aria-hidden="true"/>Local library</h2><p className="footnote">Recordings and folders stay in this app’s private storage. Removing an imported recording does not delete its original file.</p><button className="wide-action settings-library-link" onClick={onOpenLibrary}><FolderOpen size={20} aria-hidden="true"/><span>Open your library<small>Folders, playlists, favorites, downloads and listening insights</small></span><ArrowRight size={18} aria-hidden="true"/></button></section>}
    {section === 'about' && <><section className="settings-card settings-credits"><p className="eyebrow">DEVELOPER CREDITS</p><h2>Mohammad Shariq</h2><p className="footnote">IslamicLib is created and maintained by Mohammad Shariq.</p><button className="text-button" type="button" onClick={openDeveloperWebsite}>Personal website <ExternalLink size={15}/></button></section>
    <section className="settings-reset"><span className="settings-reset-icon"><RotateCcw size={19}/></span><span><strong>Restore IslamicLib defaults</strong><small>Reset appearance and playback preferences. Library, account, reminders and downloads stay as they are.</small></span><button className="text-button" onClick={onReset}>Reset defaults</button></section></>}
  </div></LocalizedTree>;
}

