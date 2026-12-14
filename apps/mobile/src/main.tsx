import { useDialogFocus } from './use-dialog-focus';
import { audioTitle } from './audio-title';
import { playlistAfter } from './playlist-playback';
import { PlaylistPicker } from './playlist-picker';
import { RecitationText } from './recitation-text';
import { PrayerSky, prayerSkyPhase } from './prayer-sky';
import { AnimatedNumber } from './animated-number';
import { currentAndroidLocation, requestInitialLocationPermission } from './android-location';
import { roomPlaybackAction } from './room-playback';
import { FeedbackHost, confirmAction, notify, promptAction } from './feedback';
import { RangeControl } from './range-control';
import { MessageCard } from './message-card';
import { createQueueKeys } from './queue-animation';
import { readWebPlayerState, saveWebPlayerState, clearWebPlayerState } from './web-player-state';
import { CommandPalette } from './command-palette';
import { useMonitorRefreshRate } from '../../desktop/src/lib/refreshRate';
import { fpsOptionsForDisplay, effectiveVisualizerFps } from './player-preferences';
import { useArtworkColors } from './artwork-color';
import { TrackOptions } from './track-options';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { StartupSplash } from './startup-splash';
import { ChoiceField } from './choice-field';
import { dismissPlayerSwipe, playerSwipe } from './gestures';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { convertFileSrc, invoke, isTauri } from '@tauri-apps/api/core';
import { onBackButtonPress } from '@tauri-apps/api/app';
import { ArrowLeft, ArrowRight, AudioLines, BookOpen, Cast, ChevronDown, ChevronUp, Compass, Download, Gauge, Headphones, Heart, Home, Keyboard, Library, ListMusic, Menu, Disc3, Mic2, Clock3, Folder, ChartNoAxesColumn, User, LifeBuoy, Maximize2, MoonStar, Pause, Play, Plus, Radio, Repeat2, Search, Settings2, Shuffle, SkipBack, SkipForward, Trash2, X, Zap, RotateCw, Bookmark, Copy, Link2 } from 'lucide-react';
import { getSurah, recitationUrl, quranReciters, quranTranslationLanguages, type QuranReciterId, type QuranTranslationCode, type Surah } from '../../desktop/src/services/quran';
import { computePrayerTimes, prayerPlaces, prayerNames, prayerLabels, prayerMethods, type PrayerMethodId, type AsrMadhab } from '../../desktop/src/services/worship';
import { listRecordings, saveRecording, removeRecording, setRecordingFavorite, listPlaylists, savePlaylist, deletePlaylist, listDownloads, saveDownload, removeDownloadRecord, syncDeviceRecordings, type DeviceLibraryItem, type OfflineDownload, type LocalPlaylist, type LocalRecording } from './library';
import { Artwork } from './artwork';
import { ArtworkStack } from './artwork-stack';
import { useQuranTools } from './quran-state';
import type { CatalogLyrics } from './discovery';
import { cachedCatalogRequest, catalogCacheTtl } from './catalog-cache';
import type { DetailTarget } from './catalog-detail';
import { readPreferences, savePreferences } from './preferences';
import { browseRecordings, recordingTitle, readLibraryView, saveLibraryView, type LibraryGroup, type LibrarySort } from './library-browse';
import { addRecent, readQueue, readRecent, saveQueue, saveRecent, type QueueEntry } from './listening-state';
import { QueueSnapshots } from './queue-snapshots';
import { createAccountHistoryTracker } from './account-history';
import { SleepTimer } from './sleep-timer';
import { ListeningStats, loadStats } from './listening-stats';
import { useReminders } from './reminders';
import { DhikrCounter } from './dhikr';
import { androidPlaybackAvailable, listenNative, playNative, setNativeQueue, pauseNative, resumeNative, stopNative, nativeStatus, seekNative, chooseMusicFolderNative, chooseAudioFilesNative, scanMusicFoldersNative, removeMusicFolderNative, setMusicItemExcludedNative, openExternalNative, enterPictureInPictureNative, type NativePlaybackEvent, type NativeQueueSource } from './native-player';
import { openCastPickerNative, openOutputPickerNative, setNativeEqualizer, setNativePlaybackSpeed, setNativeVolume, requestVisualizationPermission } from './native-player';
import { ArtworkBackdrop } from './artwork-backdrop';
import { EqualizerDialog } from './equalizer-dialog';
import { defaultPlayerPreferences, readPlayerPreferences, savePlayerPreferences, type PlayerPreferences } from './player-preferences';
import { resumeWebAudio, setWebEqualizer } from './audio-effects';
import { DEFAULT_DARK_THEME, DEFAULT_LIGHT_THEME, themeAccent, themeMode } from '../../desktop/src/lib/themes';
import type { ThemeId, UiLanguage } from '../../desktop/src/types';
import { navLabelKey, t, uiDirection } from '../../desktop/src/lib/i18n';
import { configureAndroidShell } from './native-shell';
import { readMobileAppSettings, saveMobileAppSettings, defaultMobileAppSettings, type MobileAppSettings } from './app-settings';
import { checkForAndroidUpdate, getInstalledVersion, isTrustedAndroidApk, type AndroidUpdateInfo } from './app-updater';
import { LocalizedTree, useMobileLanguage } from './mobile-i18n';
import quranFont from '../assets/fonts/AmiriQuran-Regular.ttf';
import '../../desktop/src/inter-fonts.css';
import './themes.css';
import './style.css';
import './queue-snapshots.css';

const Collections = React.lazy(() => import('./collections').then((module) => ({ default: module.Collections })));
const WorshipTools = React.lazy(() => import('./worship-tools').then((module) => ({ default: module.WorshipTools })));
const Discovery = React.lazy(() => import('./discovery').then((module) => ({ default: module.Discovery })));
const CatalogDetail = React.lazy(() => import('./catalog-detail').then((module) => ({ default: module.CatalogDetail })));
const AccountFavorites = React.lazy(() => import('./account-favorites').then((module) => ({ default: module.AccountFavorites })));
const AccountPlaylists = React.lazy(() => import('./account-playlists').then((module) => ({ default: module.AccountPlaylists })));
const AccountSettings = React.lazy(() => import('./account-settings').then((module) => ({ default: module.AccountSettings })));
const AccountNotifications = React.lazy(() => import('./account-notifications').then((module) => ({ default: module.AccountNotifications })));
const AccountReminders = React.lazy(() => import('./account-reminders').then((module) => ({ default: module.AccountReminders })));
const ListeningInsights = React.lazy(() => import('./listening-insights').then((module) => ({ default: module.ListeningInsights })));
const SettingsPanel = React.lazy(() => import('./settings-panel').then((module) => ({ default: module.SettingsPanel })));
const AccountPlayerState = React.lazy(() => import('./account-player-state').then((module) => ({ default: module.AccountPlayerState })));
const MobileVisualizer = React.lazy(() => import('./mobile-visualizer').then((module) => ({ default: module.MobileVisualizer })));
const LyricsPanel = React.lazy(() => import('./lyrics-panel').then((module) => ({ default: module.LyricsPanel })));
import { QuranLibraryTools } from './quran-tools';
import { SurahList } from './surah-list';
import { VerseTafsir, QuranDaily, saveLastRead } from './quran-tools';
import { globalVerseNumber } from '../../desktop/src/services/quran';
import { pageOfVerse, juzOfVerse } from '../../desktop/src/data/quranMeta';
import type { SavedState } from './account-player-state';
import { QuickGuide } from './quick-guide';
import { Welcome, WELCOME_KEY, shouldShowWelcome } from './welcome';
import { ShortcutGuide } from './shortcut-guide';
import { SupportPanel } from './support-panel';

type Page = 'home' | 'discover' | 'quran' | 'practice' | 'library' | 'support' | 'settings';
type Destination = Page | 'albums' | 'reciters' | 'playlists' | 'favorites' | 'recent' | 'queue' | 'stats' | 'folders' | 'downloads' | 'account';
type CatalogTrack = { id: string; slug: string; title: string; primaryArtist?: { name?: string }; artworkUrl?: string | null; downloadAllowed?: boolean; lyrics?: CatalogLyrics | null };
type SurahSummary = (typeof import('./assets/quran-surahs.json'))[number];
type Dua = (typeof import('../../desktop/src/data/duas'))['duas'][number];
type CatalogResult = { items?: CatalogTrack[]; pages?: number };
type QuranAudioDownload = { id: string; path: string; size: number; surah: number; reciter: QuranReciterId };
type LocalTrack = { id: string; name: string; url: string; subtitle: string; artworkFile?: Blob; artworkUrl?: string | null; artworkUri?: string | null; localArtworkUrl?: string | null; lyrics?: string; catalogLyrics?: CatalogLyrics | null; nativeUri?: string; catalogId?: string };
type DeviceFolder = { uri: string; name: string };
const DEVICE_FOLDERS_KEY = 'islamiclib-mobile-device-folders-v1';
function readDeviceFolders(): DeviceFolder[] { try { const value = JSON.parse(localStorage.getItem(DEVICE_FOLDERS_KEY) ?? '[]'); return Array.isArray(value) ? value.filter((item): item is DeviceFolder => Boolean(item && typeof item.uri === 'string' && typeof item.name === 'string')) : []; } catch { return []; } }
const DEVICE_HIDDEN_KEY = 'islamiclib-mobile-hidden-device-audio-v1';
function readHiddenDeviceAudio(): DeviceLibraryItem[] { try { const value: unknown = JSON.parse(localStorage.getItem(DEVICE_HIDDEN_KEY) ?? '[]'); return Array.isArray(value) ? value.filter((item): item is DeviceLibraryItem => Boolean(item && typeof item.id === 'string' && typeof item.name === 'string' && typeof item.sourceUri === 'string' && typeof item.path === 'string')) : []; } catch { return []; } }
function audioFileUri(path: string): string { return `file://${path.split('/').map((part) => encodeURIComponent(part)).join('/')}`; }
const tabs: { id: Page; label: string; Icon: typeof Home }[] = [
  { id: 'home', label: 'Home', Icon: Home }, { id: 'discover', label: 'Discover', Icon: Compass },
  { id: 'quran', label: "Qur'an", Icon: BookOpen }, { id: 'practice', label: 'Practice', Icon: MoonStar },
  { id: 'library', label: 'Library', Icon: Library },
];
const appDestinations: { id: Destination; label: string }[] = [
  { id: 'home', label: 'Home' }, { id: 'discover', label: 'Online catalog' }, { id: 'quran', label: "Qur’an" }, { id: 'practice', label: 'Worship' },
  { id: 'library', label: 'All recordings' }, { id: 'albums', label: 'Albums' }, { id: 'reciters', label: 'Reciters' },
  { id: 'favorites', label: 'Favorites' }, { id: 'recent', label: 'Recently played' }, { id: 'playlists', label: 'Playlists' },
  { id: 'queue', label: 'Play queue' }, { id: 'stats', label: 'Listening insights' }, { id: 'folders', label: 'Music folders' },
  { id: 'downloads', label: 'Downloads' }, { id: 'account', label: 'Account & sync' }, { id: 'support', label: 'Support & reports' }, { id: 'settings', label: 'Settings' },
];

const sidebarSections: { label: string; items: { id: Destination; label: string; Icon: typeof Home }[] }[] = [
  { label: 'Explore', items: [{ id: 'home', label: 'Listening room', Icon: Home }, { id: 'discover', label: 'Online catalog', Icon: Compass }, { id: 'library', label: 'Your library', Icon: Library }, { id: 'quran', label: 'Qur’an', Icon: BookOpen }, { id: 'practice', label: 'Prayer & dhikr', Icon: MoonStar }] },
  { label: 'More', items: [{ id: 'account', label: 'Account', Icon: User }, { id: 'settings', label: 'Settings', Icon: Settings2 }, { id: 'support', label: 'Support', Icon: LifeBuoy }] },
];

const fontStyle = `@font-face { font-family: IslamicLibQuran; src: url(${quranFont}) format('truetype'); font-display: swap; }`;

configureAndroidShell(isTauri(), navigator.userAgent);

function App() {
  const displayHz = useMonitorRefreshRate();
  const quranTools = useQuranTools();
  const reminders = useReminders();
  const [preferences] = useState(readPreferences);
  const [appSettings, setAppSettings] = useState<MobileAppSettings>(() => readMobileAppSettings(preferences.theme));
  const [preferencesError, setPreferencesError] = useState(false);
  const [targetVerse, setTargetVerse] = useState<number | null>(null);
  const [page, setPage] = useState<Page>('home');
  const [settingsStart, setSettingsStart] = useState<'appearance' | 'about'>('appearance');
  const [practiceSection, setPracticeSection] = useState<'prayer' | 'tools' | 'dhikr' | 'duas'>('prayer');
  const contentRef = useRef<HTMLElement>(null);
  const reduceMotion = useReducedMotion();
  const motionDisabled = Boolean(reduceMotion) || appSettings.powerMode === 'power-saver';
  const [activeDestination, setActiveDestination] = useState<Destination>('home');
  const [initialCollectionGroup, setInitialCollectionGroup] = useState<string | null>(null);
  const [catalogPlaylistOpen, setCatalogPlaylistOpen] = useState(false);
  useEffect(() => {
    if (motionDisabled || !contentRef.current || typeof contentRef.current.animate !== 'function') return;
    const animation = contentRef.current.animate([{ opacity: .82, transform: 'translateY(6px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 420, easing: 'ease-out' });
    return () => animation.cancel();
  }, [page, activeDestination, motionDisabled]);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [commandOpen, setCommandOpen] = useState(false);
  const [updateNotice, setUpdateNotice] = useState<AndroidUpdateInfo | null>(null);
  const [appVersion, setAppVersion] = useState('');
  useEffect(() => { let active = true; void getInstalledVersion().then((version) => { if (active) setAppVersion(version); }); return () => { active = false; }; }, []);
  const [query, setQuery] = useState('');
  const [catalogLyricsSearch, setCatalogLyricsSearch] = useState(false);
  const [catalogMood, setCatalogMood] = useState('');
  const [quranQuery, setQuranQuery] = useState('');
  const [discoverVisited, setDiscoverVisited] = useState(false);
  const catalogRequested = useRef(false);
  const pageScroll = useRef<Partial<Record<Page, number>>>({});
  const miniTouch = useRef<{ x: number; y: number } | null>(null);
  const sheetTouch = useRef<{ x: number; y: number } | null>(null);
  const suppressMiniClick = useRef(false);
  const [tracks, setTracks] = useState<CatalogTrack[]>([]);
  const [catalogPage, setCatalogPage] = useState(1);
  const [catalogPages, setCatalogPages] = useState(1);
  const [libraryView] = useState(readLibraryView);
  const [libraryGrid, setLibraryGrid] = useState(libraryView.grid);
  const [catalogError, setCatalogError] = useState('');
  const [discoveryRevision, setDiscoveryRevision] = useState(0);
  const [catalogDetail, setCatalogDetail] = useState<DetailTarget | null>(null);
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [accountBusy, setAccountBusy] = useState(false);
  const [lastCatalogTrack, setLastCatalogTrack] = useState<CatalogTrack | null>(null);
  const [favoritesVersion, setFavoritesVersion] = useState(0);
  const [accountError, setAccountError] = useState('');
  const [historySyncError, setHistorySyncError] = useState(false);
  const [translation, setTranslation] = useState<QuranTranslationCode>(preferences.translation);
  const [reciter, setReciter] = useState<QuranReciterId>(preferences.reciter);
  const [audioError, setAudioError] = useState('');
  const [chapter, setChapter] = useState<Surah | null>(null);
  const [memorise, setMemorise] = useState(false);
  const [revealedVerses, setRevealedVerses] = useState<Set<number>>(new Set());
  const [readerFontSize, setReaderFontSize] = useState(28);
  const [copyStatus, setCopyStatus] = useState('');
  const [chapterError, setChapterError] = useState('');
  const [chapterLoading, setChapterLoading] = useState(false);
  const [playlists, setPlaylists] = useState<LocalPlaylist[]>([]);
  const [selectedPlaylist, setSelectedPlaylist] = useState('');
  const [playlistDetailOpen, setPlaylistDetailOpen] = useState(false);
  const [playlistName, setPlaylistName] = useState('');
  const [downloads, setDownloads] = useState<OfflineDownload[]>([]);
  const [quranDownloads, setQuranDownloads] = useState<QuranAudioDownload[]>([]);
  const [quranDownloadBusy, setQuranDownloadBusy] = useState(false);
  const [quranDownloadError, setQuranDownloadError] = useState('');
  const [downloadStatus, setDownloadStatus] = useState('');
  const [local, setLocal] = useState<LocalRecording[]>([]);
  const [libraryLoaded, setLibraryLoaded] = useState(false);
  const [deviceFolders, setDeviceFolders] = useState<DeviceFolder[]>(readDeviceFolders);
  const [hiddenDeviceAudio, setHiddenDeviceAudio] = useState<DeviceLibraryItem[]>(readHiddenDeviceAudio);
  const [libraryError, setLibraryError] = useState('');
  const [importing, setImporting] = useState(false);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [libraryQuery, setLibraryQuery] = useState('');
  const [selectionMode, setSelectionMode] = useState(false);
  const [selectedRecordings, setSelectedRecordings] = useState<Set<string>>(new Set());
  const [playlistRequest, setPlaylistRequest] = useState<string[] | null>(null);
  const [batchBusy, setBatchBusy] = useState(false);
  const [librarySort, setLibrarySort] = useState<LibrarySort>(libraryView.sort);
  const [libraryGroup, setLibraryGroup] = useState<LibraryGroup>(libraryView.group);
  const [playing, setPlaying] = useState<LocalTrack | null>(null);
  const [playRequest, setPlayRequest] = useState(0);
  const restoredPosition = useRef<{ id: string; ms: number } | null>(null);
  const pausedWebRestore = useRef<string | null>(null);
  const webRestoreAttempted = useRef(false);
  const lastWebSave = useRef(0);
  const webSourceId = useRef('');
  const webPositionPending = useRef(false);
  const [surahSummaries, setSurahSummaries] = useState<SurahSummary[]>([]);
  const [duas, setDuas] = useState<Dua[]>([]);
  const [duaQuery, setDuaQuery] = useState('');
  const [lyricsLoad, setLyricsLoad] = useState<{ id: string; status: 'loading' | 'error' } | null>(null);
  const [lyricsRetry, setLyricsRetry] = useState(0);
  const playingId = playing?.id;
  useEffect(() => {
    if (!playingId?.startsWith('catalog:')) { setLyricsLoad(null); return; }
    const slug = playingId.slice('catalog:'.length);
    let active = true;
    setLyricsLoad({ id: playingId, status: 'loading' });
    const request = cachedCatalogRequest(`lyrics:${slug}`, () => isTauri()
      ? invoke<{ lyrics: CatalogLyrics | null }>('catalog_lyrics', { slug })
      : fetch(`https://islamiclib.vercel.app/api/catalog/tracks/${encodeURIComponent(slug)}/lyrics`).then(async (response) => {
        if (!response.ok) throw new Error('Catalog lyrics unavailable');
        return response.json() as Promise<{ lyrics: CatalogLyrics | null }>;
      }), { ttlMs: catalogCacheTtl.detail });
    void request.then(({ lyrics }) => {
      if (active) { setPlaying((item) => item?.id === playingId ? { ...item, catalogLyrics: lyrics ?? null } : item); setLyricsLoad(null); }
    }).catch(() => { if (active) setLyricsLoad({ id: playingId, status: 'error' }); });
    return () => { active = false; };
  }, [playingId, lyricsRetry]);
  const playingLocal = playing ? local.find((item) => item.id === playing.id) : undefined;
  // Native queue transitions and service restoration can arrive before the library loads.
  // Reattach the app-scoped artwork path once its recording is available.
  useEffect(() => {
    if (!playingId || !playingLocal?.artworkPath) return;
    const localArtworkUrl = convertFileSrc(playingLocal.artworkPath);
    setPlaying((current) => current?.id === playingId && current.localArtworkUrl !== localArtworkUrl ? { ...current, localArtworkUrl } : current);
  }, [playingId, playingLocal?.artworkPath]);
  const [queue, setQueue] = useState<QueueEntry[]>(readQueue);
  const queueKeys = useRef(createQueueKeys<QueueEntry>()).current(queue);
  const queueRef = useRef(queue);
  queueRef.current = queue;
  const [recent, setRecent] = useState<string[]>(readRecent);
  const [stats, setStats] = useState(loadStats);
  const [listeningStorageError, setListeningStorageError] = useState(false);
  const [queueQuery, setQueueQuery] = useState('');
  const [downloadsQuery, setDownloadsQuery] = useState('');
  const [quranPlayback, setQuranPlayback] = useState<{ surah: Surah; reciter: QuranReciterId } | null>(null);
  const [nativeReady, setNativeReady] = useState<'loading' | 'ready' | 'unavailable'>(() => androidPlaybackAvailable() ? 'loading' : 'unavailable');
  const [playerSettings, setPlayerSettings] = useState<PlayerPreferences>(readPlayerPreferences);
  const [nativeActive, setNativeActive] = useState(false);
  const [castConnected, setCastConnected] = useState(false);
  const [playerTab, setPlayerTab] = useState<'lyrics' | 'queue'>('lyrics');
  const [equalizerOpen, setEqualizerOpen] = useState(false);
  const [visualizerOpen, setVisualizerOpen] = useState(true);
  const [nativeVisualization, setNativeVisualization] = useState(false);
  const [visualizationBusy, setVisualizationBusy] = useState(false);
  const [visualizationError, setVisualizationError] = useState('');
  const [playerNotice, setPlayerNotice] = useState('');
  const [isPlaying, setIsPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playerExpanded, setPlayerExpanded] = useState(false);
  const [zenMode, setZenMode] = useState(false);
  const zenRef = useRef<HTMLElement>(null);
  useDialogFocus(zenMode && Boolean(playing), zenRef);
  const [shortcutGuideOpen, setShortcutGuideOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [welcomeOpen, setWelcomeOpen] = useState(() => shouldShowWelcome(localStorage));
  const [city, setCity] = useState(preferences.city);
  const [deviceLocation, setDeviceLocation] = useState<{ latitude: number; longitude: number; accuracy: number } | null>(null);
  const [locationStatus, setLocationStatus] = useState('');
  const [locationBusy, setLocationBusy] = useState(false);
  const locationGeneration = useRef(0);
  const [prayerMethod, setPrayerMethod] = useState(preferences.prayerMethod);
  const [madhab, setMadhab] = useState<AsrMadhab>(preferences.madhab);
  const [theme, setTheme] = useState<ThemeId>(preferences.theme);
  const playerArtworkStyle = useArtworkColors(playing?.artworkFile, playing?.artworkUrl, playing?.localArtworkUrl, themeMode(theme) === 'light');
  const [prayerAlert, setPrayerAlert] = useState('');
  const [prayerDate, setPrayerDate] = useState(() => new Date());

  const input = useRef<HTMLInputElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const announcedNativePlayback = useRef<string | null>(null);
  const playbackUrl = useRef<string | null>(null);
  const nativePlayingId = useRef('');
  const nativePlayingIndex = useRef(0);
  const engine = useRef<'web' | 'native' | 'none'>('none');
  const playerOperations = useRef<Promise<void>>(Promise.resolve());
  const statsTracker = useRef(new ListeningStats((items, saved) => { setStats(items); if (!saved) setListeningStorageError(true); }));
  const historyTracker = useRef(createAccountHistoryTracker(() => setHistorySyncError(true)));
  const historyAccepting = useRef(false);
  const playerGeneration = useRef(0);
  const recordedPlaying = useRef<string | null>(null);
  const seekGeneration = useRef(0);
  const onNativeEvent = useRef<(event: NativePlaybackEvent) => void>(() => {});
  const nativeTransition = useRef('');
  const nativeRestore = useRef('');
  const nativeQueueSources = useRef<NativeQueueSource[]>([]);
  const nativeQueueEntries = useRef<QueueEntry[]>([]);
  const skipQueueResync = useRef(false);
  const catalogGeneration = useRef(0);
  const chapterGeneration = useRef(0);
  const prayerAlertsFired = useRef(new Set<string>());
  const previousTheme = useRef(theme);
  useEffect(() => { if (!saveQueue(queue)) setListeningStorageError(true); }, [queue]);
  useEffect(() => { if (!saveLibraryView({ grid: libraryGrid, sort: librarySort, group: libraryGroup })) setListeningStorageError(true); }, [libraryGrid, librarySort, libraryGroup]);
  useEffect(() => {
    if (!androidPlaybackAvailable()) return;
    let active = true;
    const timer = window.setTimeout(() => {
      void getInstalledVersion().then((version) => checkForAndroidUpdate(version)).then((result) => {
        if (active && result.hasUpdate && isTrustedAndroidApk(result)) setUpdateNotice(result);
      }).catch(() => {});
    }, 3500);
    return () => { active = false; window.clearTimeout(timer); };
  }, []);
  useEffect(() => { if (!saveRecent(recent)) setListeningStorageError(true); }, [recent]);
  useEffect(() => { setPreferencesError(!savePreferences({ city, translation, reciter, theme, prayerMethod, madhab })); }, [city, translation, reciter, theme, prayerMethod, madhab]);
  useEffect(() => { if (!saveMobileAppSettings(appSettings)) setPreferencesError(true); }, [appSettings]);
  useEffect(() => {
    if (previousTheme.current !== theme) {
      previousTheme.current = theme;
      setAppSettings((old) => ({ ...old, accent: themeAccent(theme) }));
    }
  }, [theme]);
  useEffect(() => { let active = true; void invoke<boolean>('account_status').then((restored) => { if (active && restored) { historyAccepting.current = true; setSignedIn(true); } }).catch(() => {}); return () => { active = false; }; }, []);
  useEffect(() => { if (!savePlayerPreferences(playerSettings)) setListeningStorageError(true); }, [playerSettings]);
  useEffect(() => {
    if (!nativeActive) return;
    if (!castConnected) void setNativeEqualizer(playerSettings.equalizer, playerSettings.equalizerEnabled).catch(() => setPlayerNotice('Android audio effects are unavailable for this output.'));
    void setNativePlaybackSpeed(playerSettings.speed).catch(() => setPlayerNotice('Could not update Android playback speed.'));
    if (!castConnected) void setNativeVolume(100).catch(() => setPlayerNotice('Could not update Android playback volume.'));
  }, [playerSettings, nativeActive, castConnected]);
  useEffect(() => {
    if (engine.current !== 'web' || !audio.current) return;
    if (!setWebEqualizer(audio.current, playerSettings.equalizer, playerSettings.equalizerEnabled)) setPlayerNotice('Sound controls are unavailable here.');
    audio.current.playbackRate = playerSettings.speed;
    audio.current.volume = 1;
  }, [playerSettings, playing]);
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = theme;
    root.dataset.material = appSettings.surfaceMaterial;
    root.dataset.power = appSettings.powerMode;
    root.style.setProperty('--accent', appSettings.accent);
    root.style.setProperty('--accent-glow', `color-mix(in srgb, ${appSettings.accent} 12%, transparent)`);
  }, [theme, appSettings.accent, appSettings.surfaceMaterial, appSettings.powerMode]);
  useEffect(() => {
    const root = document.documentElement;
    const preference = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const mode = appSettings.appearanceMode === 'system' ? (preference.matches ? 'dark' : 'light') : appSettings.appearanceMode;
      root.dataset.mode = mode;
      if (themeMode(theme) !== mode) setTheme(mode === 'light' ? DEFAULT_LIGHT_THEME : DEFAULT_DARK_THEME);
    };
    apply();
    if (appSettings.appearanceMode === 'system') preference.addEventListener('change', apply);
    return () => preference.removeEventListener('change', apply);
  }, [appSettings.appearanceMode, theme]);
  useEffect(() => {
    const language = appSettings.language as UiLanguage;
    document.documentElement.dir = uiDirection(language);
    document.documentElement.lang = language;
  }, [appSettings.language]);
  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (document.visibilityState !== 'visible') return;
      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || target.closest('input, textarea, select, [contenteditable="true"], [role="textbox"]'))) return;
      if (event.key === 'Escape') {
        if (shortcutGuideOpen) { setShortcutGuideOpen(false); return; }
        if (guideOpen) { closeGuide(); return; }
        if (document.querySelector('[data-feedback-dialog]')) { window.dispatchEvent(new Event('islamiclib-back', { cancelable: true })); return; }
    if (zenMode) { setZenMode(false); return; }
        if (playerExpanded) { setPlayerExpanded(false); return; }
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setCommandOpen(true);
        return;
      }
      const key = event.key.toLowerCase();
      if (key === '?' || (event.shiftKey && key === '/')) { setShortcutGuideOpen(true); return; }
      if (event.ctrlKey || event.metaKey || event.altKey || !playing) return;
      if (event.code === 'Space') { event.preventDefault(); togglePlayback(); return; }
      if (event.shiftKey && event.key === 'ArrowLeft') { event.preventDefault(); playNeighbor(-1); return; }
      if (event.shiftKey && event.key === 'ArrowRight') { event.preventDefault(); advancePlayback(true); return; }
      if (event.key === 'ArrowLeft') { event.preventDefault(); seekTo(position - 5); return; }
      if (event.key === 'ArrowRight') { event.preventDefault(); seekTo(position + 5); return; }
      if (key === 's') toggleShuffle();
      else if (key === 'r') cycleRepeat();
      else if (key === 'f' && playingLocal) void toggleFavorite(playingLocal);
      else if (key === 'e') { setPlayerExpanded(true); setEqualizerOpen(true); }
      else if (key === 'q') { setPlayerExpanded(true); setPlayerTab('queue'); }
      else if (key === 'p' && androidPlaybackAvailable()) void enterPictureInPictureNative().catch(() => setPlayerNotice('Android could not open picture-in-picture.'));
      else if (key === 'z') setZenMode((value) => !value);
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [playing, playingLocal, playerSettings, isPlaying, position, duration, queue, shortcutGuideOpen, guideOpen, zenMode, playerExpanded, appSettings.language]);
  useEffect(() => () => { if (playbackUrl.current) URL.revokeObjectURL(playbackUrl.current); }, []);
  useEffect(() => { let active = true; void (async () => { try { const items = await listRecordings(); if (active) { setLocal(items); setLibraryLoaded(true); } if (androidPlaybackAvailable()) { const result = await scanMusicFoldersNative(); const merged = await syncDeviceRecordings(result.items ?? []); if (active) setLocal(merged); } } catch { if (active) setLibraryError('Your library could not be opened or scanned. Check folder access and retry.'); } })(); return () => { active = false; }; }, []);
  // The web fallback restores a stable local library ID and position, paused.
  // Native Media3 has its own persisted queue; never race or replace its session.
  useEffect(() => {
    if (androidPlaybackAvailable() || webRestoreAttempted.current) return;
    if (playing) { webRestoreAttempted.current = true; return; }
    if (!libraryLoaded) return;
    webRestoreAttempted.current = true;
    const saved = readWebPlayerState();
    const track = saved && local.find((item) => item.id === saved.id && item.blob);
    if (!saved || !track?.blob) return;
    const url = URL.createObjectURL(track.blob);
    playbackUrl.current = url;
    pausedWebRestore.current = track.id;
    restoredPosition.current = { id: track.id, ms: Math.round(saved.position * 1000) };
    setPosition(saved.position);
    setPlaying({ id: track.id, name: recordingTitle(track), subtitle: track.artist || 'On this device', url, artworkFile: track.blob, lyrics: track.lyrics });
  }, [libraryLoaded, local, playing]);
  useEffect(() => { try { localStorage.setItem(DEVICE_FOLDERS_KEY, JSON.stringify(deviceFolders)); } catch { setListeningStorageError(true); } }, [deviceFolders]);
  useEffect(() => { try { localStorage.setItem(DEVICE_HIDDEN_KEY, JSON.stringify(hiddenDeviceAudio)); } catch { setListeningStorageError(true); } }, [hiddenDeviceAudio]);

  useEffect(() => { let active = true; void listPlaylists().then((items) => { if (active) setPlaylists(items); }).catch(() => { if (active) setLibraryError('Your playlists could not be opened.'); }); return () => { active = false; }; }, []);

  useEffect(() => { let active = true; void listDownloads().then((items) => { if (active) setDownloads(items); }).catch(() => { if (active) setLibraryError('Your downloads could not be opened.'); }); return () => { active = false; }; }, []);
  useEffect(() => { let active = true; if (androidPlaybackAvailable()) void invoke<QuranAudioDownload[]>('quran_audio_downloads').then((items) => { if (active) setQuranDownloads(items); }).catch(() => {}); return () => { active = false; }; }, []);

  useEffect(() => {
    if (!androidPlaybackAvailable()) return;
    let disposed = false;
    let unsubscribe: (() => Promise<void>) | undefined;
    void listenNative((event) => onNativeEvent.current(event)).then((listener) => {
      if (disposed) { void listener.unregister(); return; }
      unsubscribe = () => listener.unregister(); setNativeReady('ready');
    }).catch(() => { if (!disposed) setNativeReady('unavailable'); });
    return () => { disposed = true; if (unsubscribe) void unsubscribe(); };
  }, []);
  useEffect(() => {
    if (nativeReady !== 'ready') return;
    let active = true;
    const generation = playerGeneration.current;
    void nativeStatus().then((status) => {
      if (!active || generation !== playerGeneration.current || !status.mediaId || !status.uri) return;
      nativeRestore.current = status.mediaId;
      nativePlayingId.current = status.mediaId;
      nativePlayingIndex.current = status.mediaItemIndex ?? 0;
      const restoredEntry = nativeQueueEntry(status.mediaId!, status.title || 'Now playing', status.artist || 'IslamicLib', status.artworkUri);
      nativeQueueEntries.current = [restoredEntry, ...queueRef.current].slice(0, 100);
      nativeQueueSources.current = [{ id: status.mediaId!, uri: status.uri!, title: audioTitle(status.title || restoredEntry.title), artist: status.artist || restoredEntry.artist, artworkUri: status.artworkUri }];
      if ((status.mediaItemIndex ?? 0) > 0) setQueue((current) => current.slice(status.mediaItemIndex));
      engine.current = 'native';
      setNativeActive(true); setCastConnected(Boolean(status.remote)); setIsPlaying(status.playing);
      setPosition(Math.max(0, status.positionMs / 1000)); setDuration(Math.max(0, status.durationMs / 1000));
      setPlaying({ id: status.mediaId!, name: audioTitle(status.title || 'Now playing'), subtitle: status.artist || 'IslamicLib', url: status.uri!, nativeUri: status.uri, artworkUri: status.artworkUri, artworkUrl: status.artworkUri });
    }).catch(() => {});
    return () => { active = false; };
  }, [nativeReady]);

  async function signIn(event: React.FormEvent) {
    event.preventDefault();
    if (!isTauri()) { setAccountError('Account sign-in is only available in the installed app.'); return; }
    setAccountBusy(true); setAccountError('');
    try { await invoke('account_sign_in', { email, password }); setPassword(''); historyAccepting.current = true; setHistorySyncError(false); setSignedIn(true); }
    catch { setPassword(''); setAccountError('We couldn’t sign you in. Check your email, password and connection, then try again.'); }
    finally { setAccountBusy(false); }
  }
  async function signOut() {
    setAccountBusy(true); setAccountError('');
    try { historyAccepting.current = false; historyTracker.current.finish(); await historyTracker.current.flush(); if (playing?.id.startsWith('catalog:') && engine.current === 'native') { await stopNative(); setNativeActive(false); setCastConnected(false); engine.current = 'none'; } await invoke('account_sign_out'); setSignedIn(false); setLastCatalogTrack(null); if (playing?.id.startsWith('catalog:')) { audio.current?.pause(); setPlaying(null); } }
    catch { historyAccepting.current = true; setAccountError('Could not sign out.'); }
    finally { setAccountBusy(false); }
  }
  async function playCatalog(track: CatalogTrack) {
    if (!signedIn) { setAccountError('Sign in below to listen to this recording.'); openDestination('account'); return; }
    setAccountBusy(true); setAccountError('');
    try {
      const url = await invoke<string>('account_media_url', { slug: track.slug });
      if (playbackUrl.current) URL.revokeObjectURL(playbackUrl.current);
      playbackUrl.current = null; setQuranPlayback(null); setAudioError(''); setLastCatalogTrack(track);
      setPlayRequest((value) => value + 1);
      setPlaying({ id: `catalog:${track.slug}`, name: track.title, subtitle: track.primaryArtist?.name ?? 'IslamicLib', artworkUrl: track.artworkUrl, nativeUri: url, url, catalogId: track.id, catalogLyrics: track.lyrics });
    } catch { setAccountError('This recording couldn’t be opened. Check your connection and try again.'); }
    finally { setAccountBusy(false); }
  }
  async function restoreAccountQueue(saved: SavedState) {
    if (!signedIn) throw new Error('Sign in to restore your queue.');
    const current = saved.queue[saved.currentIndex];
    if (!current) throw new Error('The saved recording is no longer available.');
    // Resolve the current source before replacing local playback or the queue.
    const url = await invoke<string>('account_media_url', { slug: current.slug });
    if (!historyAccepting.current) throw new Error('Your session ended.');
    const entries = saved.queue.slice(saved.currentIndex + 1).map(catalogQueueEntry);
    restoredPosition.current = { id: `catalog:${current.slug}`, ms: Math.min(86_400_000, Math.max(0, Math.round(saved.positionSeconds * 1000))) };
    if (playbackUrl.current) URL.revokeObjectURL(playbackUrl.current);
    playbackUrl.current = null; nativeRestore.current = ''; nativeTransition.current = '';
    setQuranPlayback(null); setAudioError(''); setLastCatalogTrack(current); skipQueueResync.current = true; setQueue(entries);
    setPlaying({ id: `catalog:${current.slug}`, name: current.title, subtitle: current.primaryArtist?.name ?? 'IslamicLib', artworkUrl: current.artworkUrl, nativeUri: url, url, catalogId: current.id });
  }
  async function saveCatalogFavorite(track: CatalogTrack) {
    if (!signedIn) { setAccountError('Sign in below to save recordings to your account.'); openDestination('account'); return; }
    setAccountBusy(true); setAccountError('');
    try { await invoke('account_favorite', { trackId: track.id, favorite: true }); setDownloadStatus('Saved to account favorites.'); notify('Saved to account favorites.'); setFavoritesVersion((value) => value + 1); }
    catch { setAccountError('Could not save this favorite.'); }
    finally { setAccountBusy(false); }
  }
  async function downloadCatalog(track: CatalogTrack) {
    if (!signedIn) { setAccountError('Sign in below to download this recording.'); openDestination('account'); return; }
    setAccountBusy(true); setAccountError(''); setDownloadStatus(`Downloading ${audioTitle(track.title)}…`);
    try {
      const result = await invoke<{ id: string; path: string; filename: string; size: number }>('account_download', { slug: track.slug });
      const item: OfflineDownload = { ...result, title: track.title, artist: track.primaryArtist?.name ?? 'IslamicLib', artworkUrl: track.artworkUrl, addedAt: Date.now() };
      try { await saveDownload(item); } catch (error) { await invoke('remove_download', { id: result.id }).catch(() => undefined); throw error; }
      setDownloads((old) => [item, ...old]); setDownloadStatus('Saved to Downloads in your library.'); notify('Saved to Downloads.');
    } catch { setDownloadStatus(''); setAccountError('This recording couldn’t be downloaded. Check your connection and device storage, then try again.'); }
    finally { setAccountBusy(false); }
  }
  function playDownload(item: OfflineDownload) {
    setPlayRequest((value) => value + 1);
    if (playbackUrl.current) URL.revokeObjectURL(playbackUrl.current);
    playbackUrl.current = null; setQuranPlayback(null); setAudioError('');
    setPlaying({ id: `download:${item.id}`, name: item.title, subtitle: item.artist, url: convertFileSrc(item.path), nativeUri: `file://${item.path.split('/').map(encodeURIComponent).join('/')}`, artworkUrl: item.artworkUrl });
  }
  async function removeDownloaded(item: OfflineDownload) {
    if (!await confirmAction(`Remove downloaded “${audioTitle(item.title)}” from this device?`)) return;
    try {
      await invoke('remove_download', { id: item.id }); await removeDownloadRecord(item.id);
      setDownloads((old) => old.filter((download) => download.id !== item.id));
      if (playing?.id === `download:${item.id}`) { audio.current?.pause(); setPlaying(null); }
    } catch { setLibraryError('Could not remove the download.'); }
  }
  async function loadCatalog(term = '', lyrics = catalogLyricsSearch, mood = catalogMood, pageNumber = 1) {
    const generation = ++catalogGeneration.current;
    setCatalogLoading(true); setCatalogError('');
    try {
      const query = term.trim();
      const result = await cachedCatalogRequest<CatalogResult>(`search:${query.toLowerCase()}:lyrics:${lyrics}:mood:${mood}:page:${pageNumber}:limit:30`, () => isTauri()
        ? invoke<CatalogResult>('catalog_search', { query, page: pageNumber, lyrics, mood })
        : fetch(`https://islamiclib.vercel.app/api/catalog/tracks?${lyrics ? 'lyrics' : 'q'}=${encodeURIComponent(query)}&mood=${encodeURIComponent(mood)}&page=${pageNumber}&limit=30`).then((r) => { if (!r.ok) throw Error('Catalog unavailable'); return r.json() as Promise<CatalogResult>; }),
      { ttlMs: catalogCacheTtl.search, persist: false });
      if (generation === catalogGeneration.current) { setTracks(Array.isArray(result.items) ? result.items : []); setCatalogPage(pageNumber); setCatalogPages(Math.max(1, Number(result.pages) || 1)); }
    } catch { if (generation === catalogGeneration.current) { setTracks([]); setCatalogError('Check your internet connection and try again. If it still doesn’t load, the service may be temporarily unavailable.'); } }
    finally { if (generation === catalogGeneration.current) setCatalogLoading(false); }
  }
  async function openChapter(id: number, language: QuranTranslationCode = translation, verse: number | null = null) {
    setTargetVerse(verse);
    const generation = ++chapterGeneration.current;
    setChapter(null); setChapterError(''); setChapterLoading(true);
    try { const value = await getSurah(id, language); if (generation === chapterGeneration.current) { setChapter(value); setRevealedVerses(new Set()); saveLastRead(id, verse ?? 1); } }
    catch { if (generation === chapterGeneration.current) setChapterError('Unable to load this surah. Check your connection and try again.'); }
    finally { if (generation === chapterGeneration.current) setChapterLoading(false); }
  }
  async function copyQuranText(text: string) { try { await navigator.clipboard.writeText(text); setCopyStatus(''); notify('Copied to clipboard.'); } catch { setCopyStatus('Could not copy. Clipboard access is unavailable.'); notify('Could not copy. Clipboard access is unavailable.', 'error'); } }
  async function downloadQuranSurah(id: number, reader: QuranReciterId) {
    setQuranDownloadBusy(true); setQuranDownloadError('');
    try { const item = await invoke<QuranAudioDownload>('quran_audio_download', { surah: id, reciter: reader }); setQuranDownloads((old) => [item, ...old.filter((entry) => entry.id !== item.id)]); }
    catch { setQuranDownloadError('This recitation couldn’t be downloaded. Check your connection and device storage, then try again.'); }
    finally { setQuranDownloadBusy(false); }
  }
  function playQuranDownload(item: QuranAudioDownload) {
    setPlayRequest((value) => value + 1);
    const summary = surahSummaries.find((surah) => surah.id === item.surah);
    if (playbackUrl.current) URL.revokeObjectURL(playbackUrl.current);
    playbackUrl.current = null; setQuranPlayback(null); setAudioError('');
    setPlaying({ id: `quran-full:${item.id}`, name: summary?.transliteration || `Surah ${item.surah}`, subtitle: quranReciters.find((reader) => reader.id === item.reciter)?.name || item.reciter, url: convertFileSrc(item.path), nativeUri: audioFileUri(item.path) });
  }
  async function removeQuranDownload(item: QuranAudioDownload) {
    try { await invoke('remove_quran_audio_download', { id: item.id }); setQuranDownloads((old) => old.filter((entry) => entry.id !== item.id)); if (playing?.id === `quran-full:${item.id}`) closePlayer(); }
    catch { setQuranDownloadError('Could not remove the offline recitation.'); }
  }
  useEffect(() => { if (page === 'discover' && !catalogRequested.current) { catalogRequested.current = true; void loadCatalog(); } }, [page]);
  useEffect(() => {
    if (page !== 'quran' || surahSummaries.length) return;
    let active = true;
    void import('./assets/quran-surahs.json').then((module) => { if (active) setSurahSummaries(module.default as SurahSummary[]); });
    return () => { active = false; };
  }, [page, surahSummaries.length]);
  useEffect(() => {
    if (practiceSection !== 'duas' || duas.length) return;
    let active = true;
    void import('../../desktop/src/data/duas').then((module) => { if (active) setDuas(module.duas); });
    return () => { active = false; };
  }, [practiceSection, duas.length]);
  useEffect(() => { if (chapter && targetVerse) { document.getElementById(`verse-${chapter.id}-${targetVerse}`)?.scrollIntoView({ block: 'center' }); setTargetVerse(null); } }, [chapter, targetVerse]);
  const cityPlace = prayerPlaces.find((p) => p.id === city) ?? prayerPlaces[0]!;
  const place = useMemo(() => deviceLocation ? { ...cityPlace, id: 'device', label: 'Current device location', latitude: deviceLocation.latitude, longitude: deviceLocation.longitude, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone || cityPlace.timeZone } : cityPlace, [cityPlace, deviceLocation]);
  useEffect(() => {
    if (!androidPlaybackAvailable()) return;
    const timer = window.setTimeout(() => { void requestInitialLocationPermission().catch(() => {}); }, 1500);
    return () => window.clearTimeout(timer);
  }, []);
  function useCurrentLocation() {
    const generation = ++locationGeneration.current;
    setLocationBusy(true); setLocationStatus('Getting your location…');
    const apply = ({ latitude, longitude, accuracy }: { latitude: number; longitude: number; accuracy: number }) => {
      if (generation !== locationGeneration.current) return;
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude) > 90 || Math.abs(longitude) > 180) { setLocationStatus('Location was invalid. Choose a city instead.'); setLocationBusy(false); return; }
      setDeviceLocation({ latitude, longitude, accuracy }); setLocationStatus(`Using device location · accuracy approximately ${Math.round(accuracy)} m. City default method follows ${cityPlace.label}; verify the calculation method below.`); setLocationBusy(false);
    };
    if (androidPlaybackAvailable()) {
      void currentAndroidLocation().then((result) => {
        if (generation !== locationGeneration.current) return;
        if (result) apply(result); else { setLocationBusy(false); setLocationStatus('Allow location in app settings, then tap Use current location again.'); }
      }).catch(() => { if (generation === locationGeneration.current) { setLocationBusy(false); setLocationStatus('Could not get a location. Check Android location services or choose a city.'); } });
      return;
    }
    if (!navigator.geolocation) { setLocationBusy(false); setLocationStatus('Location is unavailable here. Choose a city instead.'); return; }
    navigator.geolocation.getCurrentPosition((result) => apply(result.coords), (error) => { if (generation !== locationGeneration.current) return; setLocationBusy(false); setLocationStatus(error.code === 1 ? 'Location permission denied. Allow it in device settings or choose a city.' : 'Could not get a location. Check location services or choose a city.'); }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  }
  useEffect(() => {
    if (page !== 'practice') return;
    const refresh = () => { if (document.visibilityState === 'visible') setPrayerDate(new Date()); };
    refresh();
    document.addEventListener('visibilitychange', refresh);
    const timer = window.setInterval(refresh, 60_000);
    return () => { document.removeEventListener('visibilitychange', refresh); window.clearInterval(timer); };
  }, [page]);
  const prayerTimes = useMemo(() => computePrayerTimes({ ...place, method: prayerMethod === 'city' ? place.method : prayerMethod, madhab, date: prayerDate }), [place, prayerDate, prayerMethod, madhab]);
  const nextPrayer = useMemo(() => {
    const names = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;
    const next = names.find((name) => prayerTimes[name].getTime() > prayerDate.getTime());
    if (next) return { name: next, time: prayerTimes[next], tomorrow: false };
    const tomorrow = new Date(prayerDate.getTime() + 24 * 60 * 60 * 1000);
    const times = computePrayerTimes({ ...place, method: prayerMethod === 'city' ? place.method : prayerMethod, madhab, date: tomorrow });
    return { name: 'fajr' as const, time: times.fajr, tomorrow: true };
  }, [prayerTimes, prayerDate, place, prayerMethod, madhab]);
  useEffect(() => {
    if (!appSettings.prayerAlerts) return;
    const names = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;
    const check = () => {
      if (document.visibilityState !== 'visible') return;
      const now = new Date();
      const schedule = computePrayerTimes({ ...place, method: prayerMethod === 'city' ? place.method : prayerMethod, madhab, date: now });
      for (const name of names) {
        const at = schedule[name];
        const key = `${now.toDateString()}-${name}`;
        if (now.getTime() >= at.getTime() && now.getTime() < at.getTime() + 60_000 && !prayerAlertsFired.current.has(key)) {
          prayerAlertsFired.current.add(key);
          setPrayerAlert(`It is time for ${prayerLabels[name].label}.`);
        }
      }
    };
    check();
    const timer = window.setInterval(check, 20_000);
    return () => window.clearInterval(timer);
  }, [appSettings.prayerAlerts, place, prayerMethod, madhab]);
  const libraryGroups = useMemo(() => browseRecordings(local, libraryQuery, favoritesOnly, librarySort, libraryGroup), [local, libraryQuery, favoritesOnly, librarySort, libraryGroup]);
  function go(next: Page) { if (next === 'discover') setDiscoverVisited(true); if (next !== page) { pageScroll.current[page] = window.scrollY; window.requestAnimationFrame(() => window.scrollTo({ top: pageScroll.current[next] ?? 0, behavior: 'instant' })); } setActiveDestination(next); setSidebarOpen(false); setPage(next); }
  useEffect(() => { if (!sidebarOpen) return; const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape') setSidebarOpen(false); }; window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey); }, [sidebarOpen]);
  function finishWelcome() { setWelcomeOpen(false); try { localStorage.setItem(WELCOME_KEY, '1'); } catch { /* Continue for this session when storage is unavailable. */ } }
  function closeGuide() { setGuideOpen(false); try { localStorage.setItem('islamiclib-mobile-guide-complete-v1', '1'); } catch { /* Guide dismissal is best effort. */ } }
  function openZen() { setPlayerExpanded(false); setZenMode(true); }
  function enterPictureInPicture() { void enterPictureInPictureNative().catch(() => setPlayerNotice('Android could not open picture-in-picture.')); }
  function openDestination(destination: Destination, group: string | null = null) {
    setInitialCollectionGroup(group);
    if (destination === 'playlists') setPlaylistDetailOpen(false);
    if (destination === 'home' || destination === 'discover' || destination === 'quran' || destination === 'practice' || destination === 'library' || destination === 'support' || destination === 'settings') {
      go(destination);
      return;
    }
    if (destination === 'account') {
      go('discover'); setActiveDestination('account'); window.scrollTo({ top: 0, behavior: 'instant' });
      return;
    }
    setLibraryQuery('');
    go('library'); setActiveDestination(destination); window.scrollTo({ top: 0, behavior: 'instant' });
  }
  useEffect(() => {
    if (page !== 'library' || activeDestination !== 'playlists' || !playlistDetailOpen) return;
    const back = (event: Event) => { event.preventDefault(); setPlaylistDetailOpen(false); };
    window.addEventListener('islamiclib-back', back);
    return () => window.removeEventListener('islamiclib-back', back);
  }, [page, activeDestination, playlistDetailOpen]);
  // Android back closes the current layer or returns to the previous app destination.
  const backRoutes = useRef<{ page: Page; destination: Destination }[]>([]);
  const backIsNavigating = useRef(false);
  useEffect(() => {
    const routes = backRoutes.current;
    if (backIsNavigating.current) { backIsNavigating.current = false; return; }
    const last = routes[routes.length - 1];
    if (!last || last.page !== page || last.destination !== activeDestination) routes.push({ page, destination: activeDestination });
    if (routes.length > 50) routes.shift();
  }, [page, activeDestination]);
  const onAndroidBack = useRef<() => void>(() => {});
  onAndroidBack.current = () => {
    if (zenMode) { setZenMode(false); return; }
    if (equalizerOpen) { setEqualizerOpen(false); return; }
    if (playerExpanded) { setPlayerExpanded(false); return; }
    if (commandOpen) { setCommandOpen(false); return; }
    if (sidebarOpen) { setSidebarOpen(false); return; }
    if (shortcutGuideOpen) { setShortcutGuideOpen(false); return; }
    if (guideOpen) { closeGuide(); return; }
    if (welcomeOpen) { finishWelcome(); return; }
    if (!window.dispatchEvent(new Event('islamiclib-back', { cancelable: true }))) return;
    if (catalogDetail) { setCatalogDetail(null); return; }
    if (chapter || chapterLoading || chapterError) { chapterGeneration.current++; setChapter(null); setChapterLoading(false); setChapterError(''); return; }
    const routes = backRoutes.current;
    if (routes.length > 1) {
      routes.pop(); const previous = routes[routes.length - 1]!;
      backIsNavigating.current = true; setPage(previous.page); setActiveDestination(previous.destination);
      window.scrollTo({ top: pageScroll.current[previous.page] ?? 0, behavior: 'instant' });
    } else if (page !== 'home' || activeDestination !== 'home') { go('home'); }
  };
  useEffect(() => {
    if (!androidPlaybackAvailable()) return;
    let disposed = false; let unregister: (() => Promise<void>) | undefined;
    void onBackButtonPress(() => onAndroidBack.current()).then((listener) => {
      if (disposed) void listener.unregister(); else unregister = () => listener.unregister();
    }).catch(() => {});
    return () => { disposed = true; if (unregister) void unregister(); };
  }, []);

  async function importFiles(files: FileList | null) {
    if (!files?.length) return;
    const selected = Array.from(files);
    const sidecars = new Map<string, string>();
    for (const file of selected.filter((item) => /\.(lrc|txt)$/i.test(item.name))) {
      const relative = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name;
      sidecars.set(relative.replace(/\.(lrc|txt)$/i, '').toLowerCase(), await file.text().then((text) => text.slice(0, 1_000_000)).catch(() => ''));
    }
    const incoming = selected.filter((file) => file.type.startsWith('audio/') || /\.(mp3|m4a|aac|ogg|opus|wav|flac)$/i.test(file.name));
    if (!incoming.length) { setLibraryError('No supported audio files were selected.'); return; }
    setImporting(true); setLibraryError('');
    let saved = 0;
    try {
      for (const file of incoming) { const relative = (file as File & { webkitRelativePath?: string }).webkitRelativePath || file.name; const lyricText = sidecars.get(relative.replace(/\.[^.]+$/, '').toLowerCase()) || ''; const record = await saveRecording(file, lyricText); setLocal((old) => [record, ...old]); saved++; }
    } catch { setLibraryError(`Saved ${saved} of ${incoming.length} recordings. Check available storage and try again.`); }
    finally { setImporting(false); }
  }
  async function refreshDeviceLibrary() {
    if (!androidPlaybackAvailable()) return;
    setImporting(true); setLibraryError('');
    try { const result = await scanMusicFoldersNative(); const merged = await syncDeviceRecordings(result.items ?? []); setLocal(merged); }
    catch { setLibraryError('Could not scan the selected folders. Check that Android still grants access, then retry.'); }
    finally { setImporting(false); }
  }
  async function addDeviceFolder() {
    try {
      const result = await chooseMusicFolderNative();
      if (result.cancelled || !result.uri) return;
      setDeviceFolders((old) => old.some((folder) => folder.uri === result.uri) ? old : [...old, { uri: result.uri!, name: result.name || 'Music folder' }]);
      await refreshDeviceLibrary();
    } catch { setLibraryError('Android could not grant access to that folder. Choose a folder from Files and try again.'); }
  }
  async function removeDeviceFolder(folder: DeviceFolder) {
    try { await removeMusicFolderNative(folder.uri); setDeviceFolders((old) => old.filter((item) => item.uri !== folder.uri)); await refreshDeviceLibrary(); }
    catch { setLibraryError('Could not remove folder access.'); }
  }
  async function addDeviceAudio() {
    if (!androidPlaybackAvailable()) { input.current?.click(); return; }
    try { const result = await chooseAudioFilesNative(); if (!result.cancelled) await refreshDeviceLibrary(); }
    catch { setLibraryError('Could not import the selected audio files.'); }
  }
  function play(track: LocalRecording) {
    if (!track.nativePath && !track.blob) { setAudioError('This recording is no longer available. Rescan your music folders and try again.'); return; }
    setPlayRequest((value) => value + 1);
    if (track.nativePath) {
      if (playbackUrl.current) URL.revokeObjectURL(playbackUrl.current);
      playbackUrl.current = null; setQuranPlayback(null); setAudioError('');
      const localArtworkUrl = track.artworkPath ? convertFileSrc(track.artworkPath) : null;
    setPlaying({ id: track.id, name: recordingTitle(track), subtitle: track.artist || 'On this device', url: convertFileSrc(track.nativePath), nativeUri: audioFileUri(track.nativePath), artworkUri: track.artworkPath ? audioFileUri(track.artworkPath) : null, localArtworkUrl, lyrics: track.lyrics });
      return;
    }
    if (!track.blob) { setAudioError('This recording is no longer available. Rescan your music folders and try again.'); return; }
    if (audio.current) { setWebEqualizer(audio.current, playerSettings.equalizer, playerSettings.equalizerEnabled); resumeWebAudio(); }
    const next = URL.createObjectURL(track.blob);
    if (playbackUrl.current) URL.revokeObjectURL(playbackUrl.current);
    playbackUrl.current = next; setQuranPlayback(null); setAudioError(''); setPlaying({ id: track.id, name: recordingTitle(track), url: next, subtitle: track.artist || 'On this device', artworkFile: track.blob, lyrics: track.lyrics });
  }
  function localQueueEntry(track: LocalRecording): QueueEntry { return { id: track.id, kind: 'local', title: recordingTitle(track), artist: track.artist || 'On this device', artworkUrl: track.artworkPath ? audioFileUri(track.artworkPath) : null }; }
  function catalogQueueEntry(track: CatalogTrack): QueueEntry { return { id: `catalog:${track.slug}`, kind: 'catalog', slug: track.slug, catalogId: track.id, title: track.title, artist: track.primaryArtist?.name || 'IslamicLib', artworkUrl: track.artworkUrl }; }
  function quranQueueEntry(surah: Surah, verse: number, reader: QuranReciterId = reciter): QueueEntry { return { id: `quran:${surah.id}:${verse}:${reader}`, kind: 'quran', title: `${surah.transliteration} ${surah.id}:${verse}`, artist: quranReciters.find((item) => item.id === reader)?.name || 'Qur’an recitation', surah: surah.id, verse, reciter: reader }; }
  function downloadQueueEntry(item: OfflineDownload): QueueEntry { return { id: `download:${item.id}`, kind: 'download', title: item.title, artist: item.artist, artworkUrl: item.artworkUrl }; }
  function quranDownloadQueueEntry(item: QuranAudioDownload): QueueEntry { const summary = surahSummaries.find((surah) => surah.id === item.surah); return { id: `quran-full:${item.id}`, kind: 'quran-download', title: summary?.transliteration || `Surah ${item.surah}`, artist: quranReciters.find((reader) => reader.id === item.reciter)?.name || item.reciter, surah: item.surah, reciter: item.reciter }; }
  function canPlayQueueEntry(item: QueueEntry) {
    if (item.kind === 'local') return local.some((track) => track.id === item.id);
    if (item.kind === 'catalog') return signedIn && Boolean(item.slug);
    if (item.kind === 'download') return downloads.some((track) => item.id === `download:${track.id}`);
    if (item.kind === 'quran-download') return quranDownloads.some((track) => item.id === `quran-full:${track.id}`);
    return Number.isInteger(item.surah) && Number.isInteger(item.verse) && Boolean(item.reciter);
  }
  async function playQueueEntry(item: QueueEntry) {
    if (item.kind === 'local') { const track = local.find((candidate) => candidate.id === item.id); if (track) play(track); return; }
    if (item.kind === 'catalog' && item.slug) { await playCatalog({ id: item.catalogId || item.slug, slug: item.slug, title: item.title, primaryArtist: { name: item.artist }, artworkUrl: item.artworkUrl }); return; }
    if (item.kind === 'download') { const track = downloads.find((candidate) => item.id === `download:${candidate.id}`); if (track) playDownload(track); return; }
    if (item.kind === 'quran-download') { const track = quranDownloads.find((candidate) => item.id === `quran-full:${candidate.id}`); if (track) playQuranDownload(track); return; }
    if (item.kind === 'quran' && item.surah && item.verse) {
      const chapter = await getSurah(item.surah, translation).catch(() => null);
      if (chapter) playVerse(chapter, item.verse, (item.reciter as QuranReciterId) || reciter);
    }
  }
  function currentQueueEntry(): QueueEntry | null {
    if (!playing) return null;
    const localItem = local.find((item) => item.id === playing.id);
    if (localItem) return localQueueEntry(localItem);
    if (playing.id.startsWith('catalog:')) return { id: playing.id, kind: 'catalog', slug: playing.id.slice('catalog:'.length), catalogId: playing.catalogId, title: playing.name, artist: playing.subtitle, artworkUrl: playing.artworkUrl };
    if (playing.id.startsWith('download:')) { const item = downloads.find((entry) => playing.id === `download:${entry.id}`); if (item) return downloadQueueEntry(item); }
    if (playing.id.startsWith('quran-full:')) { const item = quranDownloads.find((entry) => playing.id === `quran-full:${entry.id}`); if (item) return quranDownloadQueueEntry(item); }
    if (playing.id.startsWith('quran:') && quranPlayback) return quranQueueEntry(quranPlayback.surah, Number(playing.id.split(':')[2]), quranPlayback.reciter);
    return null;
  }
  async function nativeSourceFor(item: QueueEntry, current = false): Promise<NativeQueueSource | null> {
    let uri = current ? playing?.nativeUri : undefined;
    let artworkUri = current ? playing?.artworkUri || playing?.artworkUrl : item.artworkUrl;
    if (!uri && item.kind === 'local') {
      const track = local.find((candidate) => candidate.id === item.id);
      if (track?.nativePath) { uri = audioFileUri(track.nativePath); artworkUri = track.artworkPath ? audioFileUri(track.artworkPath) : artworkUri; }
      else return null;
    } else if (!uri && item.kind === 'catalog') {
      if (!signedIn || !item.slug) return null;
      try { uri = await invoke<string>('account_media_url', { slug: item.slug }); } catch { return null; }
    } else if (!uri && item.kind === 'quran' && item.surah && item.verse && item.reciter) {
      uri = recitationUrl(item.surah, item.verse, item.reciter as QuranReciterId);
    } else if (!uri && item.kind === 'download') {
      const track = downloads.find((candidate) => item.id === `download:${candidate.id}`); if (track) uri = audioFileUri(track.path);
    } else if (!uri && item.kind === 'quran-download') {
      const track = quranDownloads.find((candidate) => item.id === `quran-full:${candidate.id}`); if (track) uri = audioFileUri(track.path);
    }
    return uri ? { id: item.id, uri, title: audioTitle(item.title), artist: item.artist, artworkUri } : null;
  }
  async function resolveNativeQueue(positionMs = 0) {
    const current = currentQueueEntry();
    if (!current || !playing?.nativeUri) return null;
    const entries = [current, ...queue].slice(0, 100);
    const sources = await Promise.all(entries.map((entry, index) => nativeSourceFor(entry, index === 0)));
    if (sources.some((source) => source === null)) return null;
    nativeQueueEntries.current = entries;
    return { entries, sources: sources as NativeQueueSource[], positionMs };
  }
  function playVerse(surah: Surah, verse: number, reader: QuranReciterId = reciter) {
    setPlayRequest((value) => value + 1);
    saveLastRead(surah.id, verse);
    if (playbackUrl.current) URL.revokeObjectURL(playbackUrl.current);
    playbackUrl.current = null;
    setAudioError(''); setQuranPlayback({ surah, reciter: reader });
    setPlaying({ id: `quran:${surah.id}:${verse}:${reader}`, name: `${surah.transliteration} ${surah.id}:${verse}`, subtitle: quranReciters.find((item) => item.id === reader)?.name ?? 'Qur’an recitation', url: recitationUrl(surah.id, verse, reader), nativeUri: recitationUrl(surah.id, verse, reader) });
  }
  function playNeighbor(offset: number) {
    if (!playing) return;
    if (playing.id.startsWith('quran:')) {
      const [, surah, verse] = playing.id.split(':');
      if (quranPlayback && quranPlayback.surah.id === Number(surah)) {
        const next = Number(verse) + offset;
        if (next >= 1 && next <= quranPlayback.surah.totalVerses) playVerse(quranPlayback.surah, next, quranPlayback.reciter);
      }
      return;
    }
    if (playing.id.startsWith('catalog:') || playing.id.startsWith('download:')) return;
    const index = local.findIndex((item) => item.id === playing.id);
    if (index < 0) return;
    const next = local[index + offset];
    if (next) play(next);
  }
  function playQueued() {
    const available = queue.map((entry, index) => ({ entry, index })).filter(({ entry }) => canPlayQueueEntry(entry));
    const selected = playerSettings.shuffle && available.length > 1 ? available[Math.floor(Math.random() * available.length)] : available[0];
    const next = selected?.entry;
    if (!next) { setQueue([]); return false; }
    const index = selected.index;
    setQueue((old) => playerSettings.repeatMode === 'all'
      ? [...old.slice(index + 1), ...old.slice(0, index), next]
      : old.slice(index + 1));
    void playQueueEntry(next);
    return true;
  }
  function advancePlayback(manual = false) {
    if (!manual && playerSettings.repeatMode === 'one' && playing) {
      setPosition(0);
      if (engine.current === 'native') { void seekNative(0).then(() => resumeNative()).catch(() => setAudioError('Could not replay this recording.')); }
      else if (audio.current) { audio.current.currentTime = 0; void audio.current.play().catch(() => setAudioError('Audio could not be replayed.')); }
      return;
    }
    if (playQueued()) return;
    if (playing?.id.startsWith('quran:')) { playNeighbor(1); return; }
    if (!playing || playing.id.startsWith('catalog:') || playing.id.startsWith('download:')) return;
    const index = local.findIndex((track) => track.id === playing.id);
    const next = playerSettings.shuffle
      ? local.filter((track) => track.id !== playing.id)[Math.floor(Math.random() * Math.max(1, local.length - 1))]
      : local[index + 1] ?? (playerSettings.repeatMode === 'all' ? local[0] : undefined);
    if (next) play(next);
  }
  function toggleShuffle() { setPlayerSettings((old) => ({ ...old, shuffle: !old.shuffle })); }
  function cycleRepeat() { setPlayerSettings((old) => ({ ...old, repeatMode: old.repeatMode === 'off' ? 'all' : old.repeatMode === 'all' ? 'one' : 'off' })); }
  function updatePlayerSettings(next: PlayerPreferences) { setPlayerSettings(next); setPlayerNotice(''); }
  async function enableNativeVisualization() {
    setVisualizationBusy(true); setVisualizationError('');
    try { if (await requestVisualizationPermission()) setNativeVisualization(true); else setVisualizationError('Audio visualization permission was not granted.'); }
    catch { setVisualizationError('Could not request audio visualization permission.'); }
    finally { setVisualizationBusy(false); }
  }
  async function openCastPicker() {
    try { await openCastPickerNative(); setPlayerNotice('Choose a Cast device to move playback.'); }
    catch { setPlayerNotice('Google Cast could not open. Check Wi-Fi and make sure the device is on the same network.'); }
  }
  async function openOutputPicker() {
    try { await openOutputPickerNative(); setPlayerNotice('Choose an Android audio output.'); }
    catch { setPlayerNotice('Couldn’t open audio outputs. Try again or use your device’s audio settings.'); }
  }
  function moveQueue(index: number, offset: number) {
    setQueue((old) => { const target = index + offset; if (target < 0 || target >= old.length) return old; const next = [...old]; [next[index], next[target]] = [next[target]!, next[index]!]; return next; });
  }
  function enqueue(item: QueueEntry) { if (queue.length >= 1000) { notify('The queue is full.', 'error'); return; } setQueue((old) => old.length < 1000 ? [...old, { ...item }] : old); notify('Added to queue.'); }
  function shuffleQueue() {
    setQueue((old) => {
      const next = [...old];
      for (let index = next.length - 1; index > 0; index--) {
        const target = Math.floor(Math.random() * (index + 1));
        [next[index], next[target]] = [next[target]!, next[index]!];
      }
      return next;
    });
  }
  async function createPlaylist() {
    const name = playlistName.trim();
    if (!name) return;
    const playlist: LocalPlaylist = { id: crypto.randomUUID(), name: name.slice(0, 80), trackIds: [], createdAt: Date.now() };
    try { await savePlaylist(playlist); setPlaylists((old) => [...old, playlist]); setSelectedPlaylist(playlist.id); setPlaylistDetailOpen(true); setPlaylistName(''); setLibraryError(''); notify('Playlist created.'); }
    catch { setLibraryError('Could not save the playlist.'); }
  }
  async function updatePlaylist(playlist: LocalPlaylist, ids: string[]) {
    const updated = { ...playlist, trackIds: ids };
    try { await savePlaylist(updated); setPlaylists((old) => old.map((item) => item.id === updated.id ? updated : item)); setLibraryError(''); notify('Playlist updated.'); }
    catch { setLibraryError('Could not update the playlist.'); }
  }
  async function renamePlaylist(playlist: LocalPlaylist) {
    const name = (await promptAction('Rename playlist', playlist.name))?.trim();
    if (!name || name === playlist.name) return;
    const updated = { ...playlist, name: name.slice(0, 80) };
    try { await savePlaylist(updated); setPlaylists((old) => old.map((item) => item.id === updated.id ? updated : item)); }
    catch { setLibraryError('Could not rename the playlist.'); }
  }
  async function favoriteSelection() {
    setBatchBusy(true); setLibraryError('');
    try { for (const track of local.filter((item) => selectedRecordings.has(item.id) && !item.favorite)) { const updated = await setRecordingFavorite(track, true); setLocal((old) => old.map((item) => item.id === updated.id ? updated : item)); } }
    catch { setLibraryError('Some selected favorites could not be saved.'); }
    finally { setBatchBusy(false); }
  }
  async function removePlaylist(playlist: LocalPlaylist) {
    if (!await confirmAction(`Delete playlist “${playlist.name}”? Recordings will remain in your library.`)) return;
    try { await deletePlaylist(playlist.id); setPlaylists((old) => old.filter((item) => item.id !== playlist.id)); setSelectedPlaylist(''); setPlaylistDetailOpen(false); notify('Playlist deleted.'); }
    catch { setLibraryError('Could not delete the playlist.'); }
  }
  function playPlaylist(playlist: LocalPlaylist) {
    const available = playlist.trackIds.filter((id) => local.some((track) => track.id === id));
    const first = local.find((track) => track.id === available[0]);
    if (first) { setQueue(available.slice(1, 1001).map((id) => { const item = local.find((track) => track.id === id)!; return localQueueEntry(item); })); play(first); }
  }
  async function toggleFavorite(track: LocalRecording) {
    try { const updated = await setRecordingFavorite(track, !track.favorite); setLocal((old) => old.map((item) => item.id === updated.id ? updated : item)); notify(updated.favorite ? 'Added to favorites.' : 'Removed from favorites.'); }
    catch { setLibraryError('Could not update favorites.'); }
  }
  async function removeTrack(track: LocalRecording) {
    if (!await confirmAction(`Remove “${recordingTitle(track)}” from this app? The original file will not be deleted.`)) return;
    try {
      if (track.deviceManaged && track.sourceUri) {
        await setMusicItemExcludedNative(track.sourceUri, true);
        const hidden: DeviceLibraryItem = { id: track.id, name: track.name, title: track.title || track.name, artist: track.artist ?? '', album: track.album ?? '', size: track.size, duration: track.durationMs ?? 0, path: track.nativePath ?? '', artworkPath: track.artworkPath ?? null, lyrics: track.lyrics ?? '', sourceUri: track.sourceUri, addedAt: track.addedAt, folder: track.folderName ?? 'Selected audio' };
        setHiddenDeviceAudio((old) => [hidden, ...old.filter((item) => item.sourceUri !== hidden.sourceUri)]);
      }
      await removeRecording(track.id); notify('Recording removed from the app.'); setLocal((old) => old.filter((item) => item.id !== track.id)); setQueue((old) => old.filter((item) => item.id !== track.id)); setRecent((old) => old.filter((id) => id !== track.id)); setPlaylists((old) => old.map((item) => ({ ...item, trackIds: item.trackIds.filter((id) => id !== track.id) })));
      if (playing?.id === track.id) { audio.current?.pause(); if (engine.current === 'native') { void stopNative().catch(() => undefined); engine.current = 'none'; } setNativeActive(false); setPlaying(null); if (playbackUrl.current) URL.revokeObjectURL(playbackUrl.current); playbackUrl.current = null; }
    }
    catch { setLibraryError('Could not remove the recording.'); }
  }
  async function restoreDeviceAudio(item: DeviceLibraryItem) {
    try { await setMusicItemExcludedNative(item.sourceUri, false); setHiddenDeviceAudio((old) => old.filter((entry) => entry.sourceUri !== item.sourceUri)); await refreshDeviceLibrary(); }
    catch { setLibraryError('Could not restore this recording. Check Android folder access and retry.'); }
  }
  onNativeEvent.current = (event) => {
    if (engine.current !== 'native' || !event.id) return;
    let transitioned = false;
    const indexChanged = Number.isInteger(event.queueIndex) && event.queueIndex !== nativePlayingIndex.current;
    if (event.id !== nativePlayingId.current || indexChanged) {
      const nativeEntry = Number.isInteger(event.queueIndex) ? nativeQueueEntries.current[event.queueIndex!] : undefined;
      const queueOffset = event.queueIndex! > 0 && nativeEntry ? queue.indexOf(nativeEntry) : -1;
      const wrappedToStart = event.queueIndex === 0 && indexChanged && playerSettings.repeatMode === 'all';
      const queued = wrappedToStart ? nativeEntry : queueOffset >= 0 ? queue[queueOffset] : event.queueIndex! > 0 ? nativeEntry : queue.find((item) => item.id === event.id);
      const source = nativeQueueSources.current.find((item) => item.id === event.id);
      if (!queued && !source && !event.title) return;
      transitioned = true;
      nativeTransition.current = event.id;
      nativePlayingId.current = event.id;
      if (Number.isInteger(event.queueIndex)) nativePlayingIndex.current = event.queueIndex!;
      if (wrappedToStart && nativeQueueEntries.current.length > 1) {
        skipQueueResync.current = true;
        setQueue(nativeQueueEntries.current.slice(1));
      } else if (queued && !wrappedToStart) {
        const index = queueOffset >= 0 ? queueOffset : queue.findIndex((item) => item === queued || item.id === event.id);
        if (index >= 0) { skipQueueResync.current = true; setQueue((old) => old.slice(index + 1)); }
        if (queued.kind === 'quran' && queued.surah) void getSurah(queued.surah, translation).then((chapter) => setQuranPlayback({ surah: chapter, reciter: (queued.reciter as QuranReciterId) || reciter })).catch(() => setQuranPlayback(null));
        else setQuranPlayback(null);
      } else if (wrappedToStart) { skipQueueResync.current = true; setQueue([]); }
      if (wrappedToStart) {
        if (queued?.kind === 'quran' && queued.surah) void getSurah(queued.surah, translation).then((chapter) => setQuranPlayback({ surah: chapter, reciter: (queued.reciter as QuranReciterId) || reciter })).catch(() => setQuranPlayback(null));
        else setQuranPlayback(null);
      }
      const id = event.id;
      setPlaying({ id, name: audioTitle(queued?.title || event.title || 'Now playing'), subtitle: queued?.artist || event.artist || 'IslamicLib', url: event.uri || source?.uri || '', nativeUri: event.uri || source?.uri, artworkUri: queued?.artworkUrl || event.artworkUri || source?.artworkUri, artworkUrl: queued?.artworkUrl || event.artworkUri || source?.artworkUri, catalogId: queued?.catalogId });
      if (event.playing) statsTracker.current.start(id, queued?.title || event.title || 'Now playing', queued?.artist || event.artist || 'IslamicLib');
      if (queued?.kind === 'catalog' && queued.catalogId && signedIn && historyAccepting.current) historyTracker.current.start(queued.catalogId);
    }
    if (typeof event.remote === 'boolean') setCastConnected(event.remote);
    if (event.state === 'ready') { setNativeActive(true); setAudioError(''); }
    if (event.playing && announcedNativePlayback.current !== event.id) { announcedNativePlayback.current = event.id; notify(`Playing ${audioTitle(event.title || (playing?.id === event.id ? playing.name : 'recording'))}.`, 'info'); } else if (event.playing === false) announcedNativePlayback.current = null;
    if (typeof event.playing === 'boolean') { setIsPlaying(event.playing); if (event.playing) { if (!transitioned) { rememberPlayback(); startHistory(); startStats(); } } else { historyTracker.current.pause(); statsTracker.current.pause(); } }
    if (event.state === 'error') { setIsPlaying(false); const code = /^ERROR_CODE_[A-Z0-9_]{1,80}$/.test(event.message || '') ? ` (${event.message})` : ''; setAudioError(`This recording couldn’t be played${code}. Check that it is still available and try again.`); }
    if (event.state === 'ended') { historyTracker.current.finish(true); statsTracker.current.finish(true); setIsPlaying(false); if (transitioned || queue.length > 0) advancePlayback(); }
  };
  useEffect(() => {
    historyTracker.current.finish(); statsTracker.current.finish();
    if (!playing || (nativeRestore.current !== playing.id && nativeTransition.current !== playing.id && pausedWebRestore.current !== playing.id)) setPosition(0);
    setDuration(0); seekGeneration.current++; recordedPlaying.current = null;
    if (nativeReady === 'loading') return;
    const generation = ++playerGeneration.current;
    const native = nativeReady === 'ready' && Boolean(playing?.nativeUri);
    playerOperations.current = playerOperations.current.catch(() => {}).then(async () => {
      if (generation !== playerGeneration.current) return;
      if (playing && nativeRestore.current === playing.id) { nativeRestore.current = ''; nativePlayingId.current = playing.id; engine.current = 'native'; setNativeActive(true); return; }
      if (playing && nativeTransition.current === playing.id) { nativeTransition.current = ''; nativePlayingId.current = playing.id; engine.current = 'native'; setNativeActive(true); return; }
      setNativeActive(false); setCastConnected(false);
      if (engine.current === 'native') { await stopNative().catch(() => {}); engine.current = 'none'; }
      audio.current?.pause();
      if (generation !== playerGeneration.current || !playing) { setIsPlaying(false); return; }
      if (native && playing.nativeUri) {
        const id = playing.id;
        const startMs = restoredPosition.current?.id === id ? restoredPosition.current.ms : 0;
        restoredPosition.current = null;
        nativePlayingId.current = id; nativePlayingIndex.current = 0; engine.current = 'native';
        try {
          const resolved = await resolveNativeQueue();
          if (resolved) {
            nativeQueueSources.current = resolved.sources;
            try {
              await setNativeQueue(resolved.sources, id, startMs, 1, playerSettings.shuffle, playerSettings.repeatMode, playerSettings.crossfadeEnabled ? playerSettings.crossfadeSeconds : 0);
            } catch {
              nativeQueueSources.current = [];
              await playNative({ uri: playing.nativeUri, title: audioTitle(playing.name), artist: playing.subtitle, playbackId: id, artworkUri: playing.artworkUri || playing.artworkUrl, volume: 1 });
              if (startMs) await seekNative(startMs);
              setPlayerNotice('Playing this recording without the Android queue.');
            }
          } else {
            nativeQueueSources.current = [];
            await playNative({ uri: playing.nativeUri, title: audioTitle(playing.name), artist: playing.subtitle, playbackId: id, artworkUri: playing.artworkUri || playing.artworkUrl, volume: 1 });
            if (startMs) await seekNative(startMs);
          }
        }
        catch {
          await stopNative().catch(() => {});
          if (generation === playerGeneration.current && audio.current) {
             setNativeActive(false);
            engine.current = 'web'; setAudioError('Background player unavailable; playing in app only.');
            webPositionPending.current = Boolean(startMs);
            if (startMs) { const element = audio.current; element.addEventListener('loadedmetadata', () => { if (generation === playerGeneration.current) { element.currentTime = Math.min(startMs / 1000, Number.isFinite(element.duration) ? element.duration : startMs / 1000); webPositionPending.current = false; } }, { once: true }); }
             setWebEqualizer(audio.current, playerSettings.equalizer, playerSettings.equalizerEnabled); audio.current.playbackRate = playerSettings.speed; audio.current.volume = 1; webSourceId.current = playing.id; audio.current.src = playing.url; audio.current.load();
            await audio.current.play().catch(() => { setIsPlaying(false); setAudioError('Audio could not be played.'); });
          }
        }
      } else if (audio.current) {
        const startMs = restoredPosition.current?.id === playing.id ? restoredPosition.current.ms : 0;
        const restorePaused = pausedWebRestore.current === playing.id;
        pausedWebRestore.current = null;
        restoredPosition.current = null;
        webPositionPending.current = Boolean(startMs);
            if (startMs) { const element = audio.current; element.addEventListener('loadedmetadata', () => { if (generation === playerGeneration.current) { element.currentTime = Math.min(startMs / 1000, Number.isFinite(element.duration) ? element.duration : startMs / 1000); webPositionPending.current = false; } }, { once: true }); }
        setNativeActive(false); engine.current = 'web'; setWebEqualizer(audio.current, playerSettings.equalizer, playerSettings.equalizerEnabled); audio.current.playbackRate = playerSettings.speed; audio.current.volume = 1; webSourceId.current = playing.id; audio.current.src = playing.url; audio.current.load();
        if (restorePaused) setIsPlaying(false);
        else await audio.current.play().catch(() => { if (generation === playerGeneration.current) { setIsPlaying(false); setAudioError('Audio could not be played.'); } });
      }
    });
  }, [playing?.id, playing?.nativeUri, playing?.url, playRequest, nativeReady]);
  useEffect(() => {
    if (skipQueueResync.current) { skipQueueResync.current = false; return; }
    if (engine.current !== 'native' || !playing || nativePlayingId.current !== playing.id || nativeTransition.current === playing.id) return;
    let active = true;
    void nativeStatus().then(async (status) => {
      if (!active || nativePlayingId.current !== playing.id) return;
      const resolved = await resolveNativeQueue(status.positionMs);
      if (!resolved || !active || nativePlayingId.current !== playing.id) return;
      nativeQueueSources.current = resolved.sources;
      await setNativeQueue(resolved.sources, playing.id, status.positionMs, 1, playerSettings.shuffle, playerSettings.repeatMode, playerSettings.crossfadeEnabled ? playerSettings.crossfadeSeconds : 0);
    }).catch(() => {});
    return () => { active = false; };
  }, [queue]);
  useEffect(() => {
    if (!playing || (!playerExpanded && !zenMode)) return;
    let active = true;
    const refresh = () => {
      if (document.visibilityState !== 'visible' || engine.current !== 'native') return;
      const generation = playerGeneration.current, seek = seekGeneration.current;
      void nativeStatus().then((status) => {
        if (!active || generation !== playerGeneration.current || seek !== seekGeneration.current) return;
        if (typeof status.remote === 'boolean') setCastConnected(status.remote);
        setPosition(Math.max(0, status.positionMs / 1000)); setDuration(Math.max(0, status.durationMs / 1000));
      }).catch(() => {});
    };
    refresh();
    const timer = window.setInterval(refresh, 1000);
    return () => { active = false; window.clearInterval(timer); };
  }, [playing, playerExpanded, zenMode, isPlaying]);
  useEffect(() => {
    if (!nativeActive || !isPlaying || castConnected || !playing?.nativeUri || nativePlayingId.current !== playing.id) return;
    void nativeStatus().then(async (status) => {
      const resolved = await resolveNativeQueue(status.positionMs);
      if (!resolved || nativePlayingId.current !== playing.id) return;
      nativeQueueSources.current = resolved.sources;
      await setNativeQueue(resolved.sources, playing.id, status.positionMs, 1, playerSettings.shuffle, playerSettings.repeatMode, playerSettings.crossfadeEnabled ? playerSettings.crossfadeSeconds : 0);
    }).catch(() => {});
  }, [nativeActive, isPlaying, castConnected, playerSettings.shuffle, playerSettings.repeatMode, playerSettings.crossfadeEnabled, playerSettings.crossfadeSeconds]);
  function seekTo(seconds: number) {
    if (!Number.isFinite(seconds) || duration <= 0) return;
    const value = Math.max(0, Math.min(seconds, duration));
    seekGeneration.current++; setPosition(value);
    if (engine.current === 'native') void seekNative(value * 1000).catch(() => setAudioError('Could not seek in this recording.'));
    else if (audio.current) audio.current.currentTime = value;
  }
  function startStats() { if (playing) { const item = local.find((track) => track.id === playing.id); statsTracker.current.start(playing.id, playing.name, item?.artist || playing.subtitle, item?.album); } }
  async function playStat(id: string) {
    const item = local.find((track) => track.id === id);
    if (item) { play(item); return; }
    const saved = stats.find((entry) => entry.id === id);
    if (!saved) return;
    if (id.startsWith('catalog:')) {
      const slug = id.slice('catalog:'.length);
      try { const url = await invoke<string>('account_media_url', { slug }); setPlaying({ id, name: saved.title, subtitle: saved.artist || 'IslamicLib', nativeUri: url, url }); }
      catch { notify('Sign in to play this catalog recording.', 'error'); }
      return;
    }
    if (id.startsWith('download:')) {
      const download = downloads.find((entry) => id === `download:${entry.id}`);
      if (download) playDownload(download); else notify('This download is no longer available.', 'error');
      return;
    }
    if (id.startsWith('quran-full:')) {
      const download = quranDownloads.find((entry) => id === `quran-full:${entry.id}`);
      if (download) playQuranDownload(download); else notify('This download is no longer available.', 'error');
      return;
    }
    const verse = /^quran:(\d+):(\d+)(?::[^:]+)?$/.exec(id);
    if (verse) {
      const surah = await getSurah(Number(verse[1]), translation).catch(() => null);
      if (surah) playVerse(surah, Number(verse[2]), reciter); else notify('This recitation could not be loaded.', 'error');
      return;
    }
    notify('This recording is no longer available on this device.', 'error');
  }
  function startHistory() { if (signedIn && historyAccepting.current && playing?.catalogId) historyTracker.current.start(playing.catalogId); }
  function rememberPlayback() {
    if (!playing || !local.some((item) => item.id === playing.id) || recordedPlaying.current === playing.id) return;
    recordedPlaying.current = playing.id;
    setRecent((old) => addRecent(old, playing.id));
  }
  function persistWebPlayback(force = false) {
    if (engine.current !== 'web' || !playing || webSourceId.current !== playing.id || webPositionPending.current || !audio.current || !local.some((item) => item.id === playing.id && item.blob)) return;
    const now = Date.now();
    if (!force && now - lastWebSave.current < 5000) return;
    const seconds = Math.min(86400, Math.max(0, Number.isFinite(audio.current.currentTime) ? audio.current.currentTime : 0));
    if (!saveWebPlayerState({ id: playing.id, position: seconds })) setListeningStorageError(true);
    lastWebSave.current = now;
  }
  function togglePlayback() {
    if (engine.current === 'native') {
      void (isPlaying ? pauseNative() : resumeNative()).catch(() => setAudioError('Android player control failed.'));
    } else if (isPlaying) audio.current?.pause();
    else { resumeWebAudio(); void audio.current?.play().catch(() => setAudioError('Audio could not be played.')); }
  }
  function playFromRoom(track: LocalRecording) {
    const action = roomPlaybackAction(playing?.id, track.id, isPlaying);
    if (action === 'play') play(track); else togglePlayback();
  }
  useEffect(() => { if (audioError) notify(audioError, 'error'); }, [audioError]);
  useEffect(() => { if (libraryError) notify(libraryError, 'error'); }, [libraryError]);
  useEffect(() => { if (accountError) notify(accountError, 'error'); }, [accountError]);
  function closePlayer() { audio.current?.pause(); if (engine.current === 'native') void stopNative().catch(() => undefined); engine.current = 'none'; webSourceId.current = ''; webPositionPending.current = false; if (!clearWebPlayerState()) setListeningStorageError(true); setIsPlaying(false); setNativeActive(false); setZenMode(false); setPlayerExpanded(false); setPlaying(null); }
  useEffect(() => { if (!playing || !playerExpanded) setEqualizerOpen(false); }, [playing, playerExpanded]);
  const castEligible = Boolean(playing?.nativeUri?.startsWith('https://'));

  return <LocalizedTree language={appSettings.language}><div className="app">
    <style>{fontStyle}</style>
    <StartupSplash powerSaver={appSettings.powerMode === 'power-saver'}/>
    <a className="skip-link" href="#main-content">Skip to content</a>
    <span className="sr-only" role="status" aria-live="polite">{appDestinations.find((item) => item.id === activeDestination)?.label}</span>
    <AnimatePresence>{sidebarOpen && <motion.button key="navigation-scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, pointerEvents: 'none' }} transition={{ duration: motionDisabled ? 0 : .2 }} className="app-sidebar-scrim" aria-label="Close navigation" onClick={() => setSidebarOpen(false)}/>}</AnimatePresence>
    <aside id="primary-navigation" className={`app-sidebar${sidebarOpen ? ' is-open' : ''}`} aria-label="Primary navigation">
      <div className="app-sidebar-brand"><button className="brand" onClick={() => { go('home'); setSidebarOpen(false); }} aria-label="IslamicLib home">Islamic<span>Lib</span></button><small>Nasheed Player</small><button className="icon-button app-sidebar-close" aria-label="Close navigation" onClick={() => setSidebarOpen(false)}><X size={19}/></button></div>
      <nav className="app-sidebar-nav">{sidebarSections.map((section) => <section key={section.label}><p>{section.label}</p>{section.items.map(({ id, label, Icon }) => <button key={id} type="button" className={activeDestination === id ? 'is-active' : ''} aria-current={activeDestination === id ? 'page' : undefined} onClick={() => { openDestination(id); setActiveDestination(id); setSidebarOpen(false); }}><span className="sidebar-item-icon"><Icon size={19}/></span><span className="sidebar-item-label">{destinationLabelKey[id] ? t(destinationLabelKey[id]!, appSettings.language) : label}</span>{id === 'library' && <b className="navigation-count" aria-label={`${local.length} recordings`}><AnimatedNumber value={local.length}/></b>}</button>)}</section>)}</nav><footer className="app-sidebar-footer"><span>{appVersion ? `Version ${appVersion}` : 'IslamicLib'}</span><small>© {new Date().getFullYear()} IslamicLib™</small></footer>
    </aside>
    <header className="topbar"><div className="topbar-leading"><button className="icon-button app-menu-toggle" onClick={() => setSidebarOpen(true)} aria-label="Open navigation" aria-controls="primary-navigation" aria-expanded={sidebarOpen}><Menu/></button><button className="brand" onClick={() => go('home')} aria-label="IslamicLib home">Islamic<span>Lib</span></button></div><div className="topbar-actions"><button className="icon-button" onClick={() => setCommandOpen(true)} aria-label="Search pages and recordings"><Search/></button><button className="icon-button" data-tour="support" onClick={() => go('support')} aria-label="Report a problem or get support" aria-current={page === 'support' ? 'page' : undefined}><LifeBuoy/></button><button className="icon-button" onClick={() => go('settings')} aria-label="Open settings" aria-current={page === 'settings' ? 'page' : undefined}><Settings2/></button></div></header>
    {reminders.alert && <div className="reminder-alert" role="alert"><strong>{reminders.alert}</strong><button className="text-button" onClick={reminders.dismiss}>Dismiss</button></div>}
    {prayerAlert && <div className="reminder-alert" role="status"><strong>{prayerAlert}</strong><button className="text-button" onClick={() => setPrayerAlert('')}>Dismiss</button></div>}
    {updateNotice && <div className="update-available-banner" role="status"><strong>New Android update available</strong><span>v{updateNotice.latestVersion}</span><button className="text-button" onClick={() => { setUpdateNotice(null); setSettingsStart('about'); go('settings'); }}>Open updates</button><button className="text-button" aria-label="Dismiss update notice" onClick={() => setUpdateNotice(null)}><X size={16}/></button></div>}
     <main ref={contentRef} id="main-content" tabIndex={-1} className={`content${playing ? " has-player" : ""}`}>
      <React.Suspense fallback={<p className="empty loading-status" role="status">Loading…</p>}>
      {page === 'support' && <><PageTitle eyebrow="HELP &amp; FEEDBACK" title="Support IslamicLib" description="Send feedback or contact the team."/><SupportPanel/></>}
      {page === 'settings' && <>{preferencesError && <p role="alert">Settings could not be saved on this device.</p>}<div className="settings-page-title"><span aria-hidden="true"><Settings2 size={22}/></span><PageTitle eyebrow="PREFERENCES" title="Settings" description="Personalize your listening room, playback and worship alerts."/></div><div className="settings-help"><button className="text-button" onClick={() => setGuideOpen(true)}><BookOpen size={16}/> Getting started</button><button className="text-button" onClick={() => setShortcutGuideOpen(true)}><Keyboard size={16}/> Keyboard shortcuts</button></div><SettingsPanel key={settingsStart} initialSection={settingsStart} settings={appSettings} theme={theme} player={playerSettings} signedIn={signedIn} onSettings={setAppSettings} onTheme={(next) => { setTheme(next); setAppSettings((old) => ({ ...old, appearanceMode: themeMode(next), accent: themeAccent(next) })); }} onPlayer={updatePlayerSettings} onOpenAccount={() => { openDestination('account'); }} onOpenLibrary={() => go('library')} onReset={() => { void confirmAction('Restore appearance and playback defaults?').then((confirmed) => { if (confirmed) { setTheme('watermelon'); setAppSettings({ ...defaultMobileAppSettings }); setPlayerSettings({ ...defaultPlayerPreferences }); notify('Settings restored.'); } }); }}/></>}
      {page === 'library' && activeDestination === 'folders' && hiddenDeviceAudio.length > 0 && <section className="device-folders hidden-recordings" aria-label="Hidden recordings"><details><summary>Hidden recordings · {hiddenDeviceAudio.length}</summary><p className="footnote">These device recordings are excluded from scans. Restore one to add it back to your library.</p>{hiddenDeviceAudio.map((item) => <div className="device-folder" key={item.sourceUri}><span><strong>{audioTitle(item.title || item.name)}</strong><small>{item.artist || item.folder}</small></span><button className="text-button" onClick={() => void restoreDeviceAudio(item)}>Restore</button></div>)}</details></section>}
      {page === 'home' && <div className="listening-room">
        <header className="room-heading"><p className="eyebrow">YOUR SPACE</p><h1>Listening room</h1><p>Your recordings, ready when you are.</p></header>
        {!libraryLoaded ? <p className="footnote" role="status">{libraryError || 'Opening your library…'}</p> : local.length === 0 ? <section className="room-empty"><span className="room-empty-icon"><Headphones size={24}/></span><h2>Your listening starts here</h2><p>Add recordings from your device to start listening.</p><div className="room-empty-actions"><button className="primary" onClick={() => go('library')}>Add recordings <ArrowRight size={17}/></button></div></section> : <>
          {recent.some((id) => local.some((track) => track.id === id)) && <section className="home-shelf room-recent"><div className="section-head"><div><p className="eyebrow">PICK UP WHERE YOU LEFT OFF</p><h2>Recently played</h2></div><button className="text-button" onClick={() => openDestination('recent')}>See all</button></div><div className="home-recordings">{recent.map((id) => local.find((track) => track.id === id)).filter((track): track is LocalRecording => Boolean(track)).slice(0, 4).map((track) => <button className="home-recording" key={track.id} aria-label={`${roomPlaybackAction(playing?.id, track.id, isPlaying) === 'pause' ? 'Pause' : 'Play'} ${recordingTitle(track)}`} onClick={() => playFromRoom(track)}><Artwork file={track.blob} localSource={track.artworkPath ? convertFileSrc(track.artworkPath) : null}/><span><strong>{recordingTitle(track)}</strong><small>{track.artist || 'On this device'}</small></span><span className="home-recording-action" aria-hidden="true">{playing?.id === track.id && isPlaying ? <Pause size={16}/> : <Play size={16}/>}</span></button>)}</div></section>}
          {!recent.some((id) => local.some((track) => track.id === id)) && <section className="home-shelf"><div className="section-head"><div><p className="eyebrow">FROM YOUR DEVICE</p><h2>Your recordings</h2></div><button className="text-button" onClick={() => go('library')}>See all</button></div><div className="home-recordings">{local.slice(0, 4).map((track) => <button className="home-recording" key={track.id} aria-label={`${roomPlaybackAction(playing?.id, track.id, isPlaying) === 'pause' ? 'Pause' : 'Play'} ${recordingTitle(track)}`} onClick={() => playFromRoom(track)}><Artwork file={track.blob} localSource={track.artworkPath ? convertFileSrc(track.artworkPath) : null}/><span><strong>{recordingTitle(track)}</strong><small>{track.artist || 'On this device'}</small></span><span className="home-recording-action" aria-hidden="true">{playing?.id === track.id && isPlaying ? <Pause size={16}/> : <Play size={16}/>}</span></button>)}</div></section>}
          {local.some((track) => track.favorite) && <section className="home-shelf"><div className="section-head"><div><p className="eyebrow">KEPT CLOSE</p><h2>Favorites</h2></div><button className="text-button" onClick={() => openDestination('favorites')}>See all</button></div><div className="room-artwork-shelf">{local.filter((track) => track.favorite).slice(0, 8).map((track) => <button className="room-artwork-card" key={track.id} aria-label={`${roomPlaybackAction(playing?.id, track.id, isPlaying) === 'pause' ? 'Pause' : 'Play'} ${recordingTitle(track)}`} onClick={() => playFromRoom(track)}><Artwork file={track.blob} localSource={track.artworkPath ? convertFileSrc(track.artworkPath) : null}/><strong>{recordingTitle(track)}</strong><small>{track.artist || 'On this device'}</small></button>)}</div></section>}
          {local.some((track) => track.album?.trim()) && <section className="home-shelf"><div className="section-head"><div><p className="eyebrow">YOUR COLLECTION</p><h2>Albums</h2></div><button className="text-button" onClick={() => openDestination('albums')}>See all</button></div><div className="room-artwork-shelf">{[...new Map(local.filter((track) => track.album?.trim()).map((track) => [track.album!.trim(), track])).entries()].slice(0, 8).map(([name, track]) => <button className="room-artwork-card" key={name} onClick={() => openDestination('albums', name)}><Artwork file={track.blob} localSource={track.artworkPath ? convertFileSrc(track.artworkPath) : null}/><strong>{name}</strong><small>{track.artist || 'Album'}</small></button>)}</div></section>}
          {local.some((track) => track.artist?.trim()) && <section className="home-shelf"><div className="section-head"><div><p className="eyebrow">VOICES IN YOUR LIBRARY</p><h2>Artists &amp; reciters</h2></div><button className="text-button" onClick={() => openDestination('reciters')}>See all</button></div><div className="room-artwork-shelf">{[...new Map(local.filter((track) => track.artist?.trim()).map((track) => [track.artist!.trim(), track])).entries()].slice(0, 8).map(([name]) => <button className="room-artwork-card" key={name} onClick={() => openDestination('reciters', name)}><ArtworkStack tracks={local.filter((track) => track.artist?.trim() === name)}/><strong>{name}</strong><small>Artist / reciter</small></button>)}</div></section>}
        </>}
        {libraryLoaded && <>
          {!recent.some((id) => local.some((track) => track.id === id)) && <section className="home-shelf room-empty-shelf"><div className="section-head"><div><p className="eyebrow">YOUR LISTENING</p><h2>Recently played</h2></div></div><p>Recordings you play will appear here.</p></section>}
          {!local.some((track) => track.artist?.trim()) && <section className="home-shelf room-empty-shelf"><div className="section-head"><div><p className="eyebrow">VOICES IN YOUR LIBRARY</p><h2>Artists &amp; reciters</h2></div></div><p>Artists and reciters will appear here when recordings include their names.</p></section>}
          <section className="home-shelf room-playlists"><div className="section-head"><div><p className="eyebrow">YOUR COLLECTION</p><h2>Playlists</h2></div><button className="text-button" onClick={() => openDestination('playlists')}>{playlists.length ? 'See all' : 'Create'}</button></div>{playlists.length ? <div className="room-artwork-shelf">{playlists.slice(0, 8).map((playlist) => { const tracks = playlist.trackIds.flatMap((id) => { const track = local.find((item) => item.id === id); return track ? [track] : []; }); return <button className="room-artwork-card" key={playlist.id} onClick={() => { openDestination('playlists'); setSelectedPlaylist(playlist.id); setPlaylistDetailOpen(true); }}><ArtworkStack tracks={tracks}/><strong>{playlist.name}</strong><small>{playlist.trackIds.length} {playlist.trackIds.length === 1 ? 'recording' : 'recordings'}</small></button>; })}</div> : <p className="room-empty-copy">Create a playlist to keep recordings together.</p>}</section>
        </>}
        <nav className="room-shortcuts" aria-label="Listening room shortcuts"><button onClick={() => go('library')}><Library size={18}/> All recordings <ArrowRight size={16}/></button></nav>
      </div>}
      {discoverVisited && <div hidden={page !== 'discover'}><div className="catalog-page" hidden={activeDestination === 'account'}>{!catalogDetail && <PageTitle eyebrow="DISCOVER" title="Online catalog" description="Find recordings, new releases and playlists."/>}<div className="catalog-search-panel" hidden={Boolean(catalogDetail)}><form className="search" data-tour="catalog-search" onSubmit={(e) => { e.preventDefault(); void loadCatalog(query); }}><Search size={19}/><input aria-label="Search catalog" value={query} maxLength={100} onChange={(e) => setQuery(e.target.value)} placeholder="Search recordings"/>{query && <button type="button" className="catalog-clear" aria-label="Clear search" onClick={() => { setQuery(''); void loadCatalog(''); }}><X size={17}/></button>}<button type="submit">Search</button></form><div className="catalog-search-options"><label className="follow-imam"><input type="checkbox" checked={catalogLyricsSearch} onChange={(event) => { const enabled = event.target.checked; setCatalogLyricsSearch(enabled); void loadCatalog(query, enabled, catalogMood); }}/> Search inside lyrics</label><ChoiceField label="Station" value={catalogMood} options={[{value: '', label: 'All recordings'}, ...['CALM', 'SLEEP', 'FOCUS', 'KIDS', 'RAMADAN', 'EID'].map((mood) => ({ value: mood, label: mood[0] + mood.slice(1).toLowerCase() }))]} onChange={(value) => { setCatalogMood(value); void loadCatalog(query, catalogLyricsSearch, value); }}/></div></div>{catalogDetail && <CatalogDetail key={`${catalogDetail.kind}:${catalogDetail.slug}`} target={catalogDetail} onClose={() => setCatalogDetail(null)} onOpen={setCatalogDetail} onPlay={(track) => void playCatalog(track)} onDownload={(track) => void downloadCatalog(track)} onQueue={(track) => enqueue(catalogQueueEntry(track))}/>}<div hidden={Boolean(catalogDetail)}><Discovery retryRevision={discoveryRevision} suppressError={Boolean(catalogError) && !catalogPlaylistOpen} onPlaylistViewChange={setCatalogPlaylistOpen} onPlay={(track) => void playCatalog(track)} onDownload={(track) => void downloadCatalog(track)} onQueue={(track) => enqueue(catalogQueueEntry(track))} onOpen={setCatalogDetail}/></div><div className="catalog-results" hidden={Boolean(catalogDetail) || catalogPlaylistOpen}><div className="section-head"><div><p className="eyebrow">EXPLORE THE CATALOG</p><h2>Recordings</h2></div><button className="text-button catalog-refresh" disabled={catalogLoading} onClick={() => { setDiscoveryRevision((value) => value + 1); void loadCatalog(query); }}><RotateCw size={16}/> Refresh</button></div>{catalogLoading && <p className="empty loading-status" role="status">Loading recordings…</p>}{catalogError && <MessageCard title="Couldn’t load the catalog" action={<><button className="text-button" onClick={() => { setDiscoveryRevision((value) => value + 1); void loadCatalog(query); }}>Try again</button><button className="text-button" onClick={() => go('library')}>Open your library</button></>}>{catalogError}</MessageCard>}{!catalogLoading && !catalogError && tracks.length === 0 && <p className="empty">No recordings found. Try a different search or choose another station.</p>}<div className="track-list">{tracks.map((track) => <TrackOptions stacked key={track.id || track.slug} track={track} onPlay={(item) => void playCatalog(item)} onQueue={(item) => enqueue(catalogQueueEntry(item))} onDownload={(item) => void downloadCatalog(item)} onOpen={() => setCatalogDetail({ kind: 'track', slug: track.slug, track })}><article className="track"><button className="track-play" onClick={() => setCatalogDetail({ kind: 'track', slug: track.slug, track })}><Artwork url={track.artworkUrl}/><span className="track-text"><strong>{audioTitle(track.title)}</strong><small>{track.primaryArtist?.name || 'IslamicLib'}</small></span></button><button className="row-action" disabled={accountBusy} onClick={() => void saveCatalogFavorite(track)} aria-label={`Save ${track.title} to account favorites`}><Heart size={18}/></button><button className="row-action" onClick={() => enqueue(catalogQueueEntry(track))} aria-label={`Add ${track.title} to queue`}><ListMusic size={18}/></button>{track.downloadAllowed && <button className="row-action" disabled={accountBusy} onClick={() => void downloadCatalog(track)} aria-label={`Download ${track.title}`}><Download size={18}/></button>}<button className="row-action" disabled={accountBusy} onClick={() => void playCatalog(track)} aria-label={`Play ${track.title}`}><Play size={18}/></button></article></TrackOptions>)}</div>{catalogPages > 1 && <div className="catalog-pagination"><button className="text-button" disabled={catalogLoading || catalogPage <= 1} onClick={() => void loadCatalog(query, catalogLyricsSearch, catalogMood, catalogPage - 1)}>Previous</button><span>Page {catalogPage} of {catalogPages}</span><button className="text-button" disabled={catalogLoading || catalogPage >= catalogPages} onClick={() => void loadCatalog(query, catalogLyricsSearch, catalogMood, catalogPage + 1)}>Next</button></div>}</div></div><section className="account-view" hidden={activeDestination !== 'account'}><PageTitle eyebrow="YOUR ACCOUNT" title="Account & sync" description="Manage your IslamicLib account on this device."/><section className="account-panel account-identity"><div className="account-identity-head"><span className="account-identity-icon"><User size={22}/></span><div><p className="eyebrow">{signedIn ? 'YOUR ACCOUNT' : 'WELCOME BACK'}</p><h2>{signedIn ? 'Signed in' : 'Sign in to IslamicLib'}</h2></div></div>{signedIn ? <><p className="account-intro">Your account is connected on this device. Manage your saved content and preferences below.</p><button className="text-button account-signout" disabled={accountBusy} onClick={() => void signOut()}>Sign out</button></> : <><p className="account-intro">Access your account favorites, playlists, and saved listening across devices.</p><form className="account-form account-signin" onSubmit={(event) => void signIn(event)}><label>Email<input type="email" autoComplete="username" placeholder="you@example.com" required value={email} onChange={(event) => setEmail(event.target.value)}/></label><label>Password<input type="password" autoComplete="current-password" placeholder="Enter your password" required value={password} onChange={(event) => setPassword(event.target.value)}/></label><button className="primary" type="submit" disabled={accountBusy}>{accountBusy ? 'Signing in…' : 'Sign in'} <ArrowRight size={17}/></button></form></>}{accountError && <MessageCard title="Let’s try that again" action={<button className="text-button" onClick={() => setAccountError('')}>Dismiss</button>}>{accountError}</MessageCard>}{historySyncError && <p className="empty" role="alert">Some listening history could not be synchronized.</p>}{downloadStatus && <p className="empty" role="status">{downloadStatus}</p>}</section>{signedIn && <div className="account-sections"><div className="account-sections-heading"><p className="eyebrow">YOUR ISLAMICLIB ACCOUNT</p><h2>Saved &amp; synced</h2><p>Open a section to manage your account content.</p></div><AccountFavorites version={favoritesVersion} onPlay={(track) => void playCatalog(track)}/><AccountPlaylists addTrack={lastCatalogTrack} onPlay={(track) => void playCatalog(track)}/><AccountSettings onPlay={(track) => void playCatalog(track)}/><AccountReminders/><AccountPlayerState onPlay={(track) => void playCatalog(track)} onRestore={restoreAccountQueue}/><AccountNotifications onOpen={(url) => { if (androidPlaybackAvailable()) void openExternalNative(url).catch(() => setAccountError('Could not open this notification.')); else window.open(url, '_blank', 'noopener'); }}/></div>}<p className="account-privacy">Catalog streaming needs an internet connection. Your session is saved on this device and restored when you reopen the app.</p></section></div>}
      {page === 'quran' && <section className="quran-page"><PageTitle eyebrow="READ & REFLECT" title="The Qur’an" description="Browse all 114 surahs."/>
{!chapter && androidPlaybackAvailable() && quranDownloads.length > 0 && <section className="quran-offline"><details><summary>Offline recitations · {quranDownloads.length}</summary>{quranDownloads.map((item) => { const summary = surahSummaries.find((surah) => surah.id === item.surah); return <div className="device-folder" key={item.id}><button className="quran-offline-play" onClick={() => playQuranDownload(item)}><strong>{item.surah}. {summary?.transliteration || `Surah ${item.surah}`}</strong><small>{quranReciters.find((reader) => reader.id === item.reciter)?.name || item.reciter} · {(item.size / 1024 / 1024).toFixed(1)} MB</small></button><button className="row-action" aria-label={`Add Surah ${item.surah} to queue`} onClick={() => enqueue(quranDownloadQueueEntry(item))}><ListMusic size={18}/></button><button className="text-button" onClick={() => void removeQuranDownload(item)}>Remove</button></div>; })}</details></section>}
{quranDownloadError && <p className="empty" role="alert">{quranDownloadError}</p>}{(chapter || chapterLoading || chapterError) ? <><button className="back" onClick={() => { chapterGeneration.current++; setChapter(null); setChapterError(''); setChapterLoading(false); }}><ArrowLeft size={18}/> All surahs</button>{chapterLoading && <p className="empty loading-status" role="status">Loading surah…</p>}{chapterError && <p className="empty" role="alert">{chapterError}</p>}{chapter && <>{quranTools.storageError && <p className="empty" role="alert">Could not save your reading progress on this device.</p>}<div className="quran-reader-settings"><ChoiceField label="Translation" value={translation} options={quranTranslationLanguages.map((item) => ({ value: item.code, label: item.native }))} onChange={(value) => { const language = value as QuranTranslationCode; setTranslation(language); void openChapter(chapter.id, language); }}/><ChoiceField label="Reciter" value={reciter} options={quranReciters.map((item) => ({ value: item.id, label: item.name }))} onChange={(value) => setReciter(value as QuranReciterId)}/></div>{androidPlaybackAvailable() && <section className="quran-offline-actions"><button className="wide-action" disabled={quranDownloadBusy} onClick={() => { const downloaded = quranDownloads.find((item) => item.surah === chapter.id && item.reciter === reciter); if (downloaded) playQuranDownload(downloaded); else void downloadQuranSurah(chapter.id, reciter); }}><Download size={20}/><span><strong>{quranDownloadBusy ? 'Saving offline recitation…' : quranDownloads.some((item) => item.surah === chapter.id && item.reciter === reciter) ? 'Play offline recitation' : 'Download surah audio'}</strong><small>Full surah · {quranDownloads.find((item) => item.surah === chapter.id && item.reciter === reciter) ? `${((quranDownloads.find((item) => item.surah === chapter.id && item.reciter === reciter)!.size) / 1024 / 1024).toFixed(1)} MB stored offline` : 'Download for offline listening'}</small></span></button>{quranDownloadError && <p className="empty" role="alert">{quranDownloadError}</p>}</section>}<div className="quran-reader-options"><label className="field">Arabic text size <span>{readerFontSize}px</span><RangeControl min={20} max={44} value={readerFontSize} onChange={(event) => setReaderFontSize(Number(event.target.value))}/></label><button className="text-button" aria-pressed={memorise} onClick={() => { setMemorise(!memorise); setRevealedVerses(new Set()); }}>{memorise ? 'Memorisation on' : 'Memorisation off'}</button></div>{copyStatus && <p role="status" className="footnote">{copyStatus}</p>}<div className="chapter-head"><p className="eyebrow">SURAH {chapter.id}</p><h2>{chapter.transliteration}</h2><p>{chapter.translation} · {chapter.totalVerses} verses</p><p>Mushaf page {pageOfVerse(globalVerseNumber(chapter.id, 1))} · Juz {juzOfVerse(globalVerseNumber(chapter.id, 1))}</p></div>{chapter.verses.map((verse) => <article className="verse" id={`verse-${chapter.id}-${verse.id}`} key={verse.id}><div className="verse-toolbar"><span className="verse-number">{chapter.id}:{verse.id}</span><div className="verse-actions"><button className="verse-action" aria-label={quranTools.state.bookmarks.some((item) => item.surah === chapter.id && item.verse === verse.id) ? `Remove bookmark for verse ${chapter.id}:${verse.id}` : `Bookmark verse ${chapter.id}:${verse.id}`} title="Bookmark" aria-pressed={quranTools.state.bookmarks.some((item) => item.surah === chapter.id && item.verse === verse.id)} onClick={() => { saveLastRead(chapter.id, verse.id); quranTools.toggleBookmark(chapter.id, verse.id); }}><Bookmark size={18} fill={quranTools.state.bookmarks.some((item) => item.surah === chapter.id && item.verse === verse.id) ? 'currentColor' : 'none'}/></button><button className="verse-action" onClick={() => enqueue(quranQueueEntry(chapter, verse.id))} aria-label={`Add verse ${chapter.id}:${verse.id} to queue`} title="Add to queue"><ListMusic size={18}/></button><button className="verse-action" onClick={() => void copyQuranText(`${verse.text}\n${verse.translation}\n— Qur’an ${chapter.id}:${verse.id}`)} aria-label={`Copy verse ${chapter.id}:${verse.id}`} title="Copy verse"><Copy size={18}/></button><button className="verse-action" onClick={() => void copyQuranText(`https://islamiclib.vercel.app/quran/${chapter.id}/${verse.id}`)} aria-label={`Copy link to verse ${chapter.id}:${verse.id}`} title="Copy link"><Link2 size={18}/></button><button className="verse-action verse-listen" onClick={() => playVerse(chapter, verse.id)} aria-label={`Play verse ${chapter.id}:${verse.id}`} title="Listen"><Play size={18}/></button></div></div>{memorise && !revealedVerses.has(verse.id) ? <button className="wide-action" onClick={() => { setRevealedVerses((old) => new Set([...old, verse.id])); saveLastRead(chapter.id, verse.id); }}>Reveal Arabic verse</button> : <p className="arabic" lang="ar" dir="rtl" style={{ fontSize: readerFontSize }}>{verse.text}</p>}{verse.transliteration && <p className="verse-transliteration" dir="ltr">{verse.transliteration}</p>}<p className="verse-translation">{verse.translation}</p><VerseTafsir surah={chapter.id} verse={verse.id} translation={translation}/></article>)}<div className="quran-chapter-navigation"><button className="text-button" disabled={chapter.id <= 1} onClick={() => void openChapter(chapter.id - 1)}>Previous surah</button><button className="text-button" disabled={chapter.id >= 114} onClick={() => void openChapter(chapter.id + 1)}>Next surah</button></div></>}</> : <><QuranDaily translation={translation} onOpen={(surah, verse) => void openChapter(surah, translation, verse)}/><QuranLibraryTools state={quranTools.state} storageError={quranTools.storageError} onOpen={(surah, verse) => void openChapter(surah, translation, verse)} onStartPlan={quranTools.startPlan} onToggleDay={quranTools.toggleDay} onCancelPlan={quranTools.cancelPlan}/><SurahList surahs={surahSummaries} query={quranQuery} onQuery={setQuranQuery} onOpen={(id) => void openChapter(id)}/></>}</section>}
      {page === 'practice' && <section className="practice-page"><PageTitle eyebrow="DAILY PRACTICE" title="A moment to pause" description="Prayer times and remembrance, at your pace."/><nav className="library-destinations" aria-label="Worship sections">{([['prayer', 'Prayer times', Clock3], ['tools', 'Worship tools', Compass], ['dhikr', 'Dhikr', AudioLines], ['duas', 'Supplications', BookOpen]] as const).map(([id, label, Icon]) => <button key={id} type="button" aria-current={practiceSection === id ? 'page' : undefined} onClick={() => setPracticeSection(id)}><Icon size={16} aria-hidden="true"/>{label}</button>)}</nav>{practiceSection === 'prayer' && <><div className="section-head"><div><p className="eyebrow">YOUR DAILY SCHEDULE</p><h2>Prayer times</h2></div><MoonStar size={20}/></div><div className="prayer-location"><ChoiceField label="Location" value={deviceLocation ? 'device' : city} options={[...(deviceLocation ? [{ value: 'device', label: 'Current device location' }] : []), ...prayerPlaces.map((p) => ({ value: p.id, label: p.label }))]} onChange={(value) => { if (value === 'device') return; locationGeneration.current++; setLocationBusy(false); setDeviceLocation(null); setLocationStatus(''); setCity(value); }}/><button type="button" className="location-action" data-tour="location" disabled={locationBusy} onClick={useCurrentLocation}><Compass size={17}/>{locationBusy ? 'Getting location…' : 'Use current location'}</button>{locationStatus && <p className="footnote" role="status">{locationStatus}</p>}</div><div className="prayer-options"><ChoiceField label="Calculation method" value={prayerMethod} options={[{ value: 'city', label: 'Selected city default' }, ...prayerMethods.map((item) => ({ value: item.id, label: item.label }))]} onChange={(value) => setPrayerMethod(value as PrayerMethodId | 'city')}/><ChoiceField label="Asr calculation" value={madhab} options={[{ value: 'hanafi', label: 'Hanafi' }, { value: 'shafi', label: 'Standard' }]} onChange={(value) => setMadhab(value as AsrMadhab)}/></div><PrayerSky phase={prayerSkyPhase(prayerDate, prayerTimes, place.timeZone)} now={prayerDate} schedule={prayerTimes} timeZone={place.timeZone}><section className="next-prayer-card" aria-label="Next prayer"><span className="next-prayer-icon"><MoonStar size={21}/></span><div><span>Next prayer{nextPrayer.tomorrow ? ' · tomorrow' : ''}</span><strong>{prayerLabels[nextPrayer.name].label}</strong></div><time dateTime={nextPrayer.time.toISOString()}>{new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', timeZone: place.timeZone }).format(nextPrayer.time)}</time></section><div className="prayers">{prayerNames.map((name) => <div className={!nextPrayer.tomorrow && nextPrayer.name === name ? 'is-next' : undefined} data-sky={name === 'fajr' || name === 'sunrise' ? 'sunrise' : name === 'maghrib' ? 'sunset' : name === 'isha' ? 'night' : 'day'} key={name}><span>{prayerLabels[name].label}</span><strong>{new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', timeZone: place.timeZone }).format(prayerTimes[name])}</strong></div>)}</div></PrayerSky><p className="footnote">Calculated for {place.label} using {prayerMethods.find((method) => method.id === (prayerMethod === 'city' ? place.method : prayerMethod))?.label || (prayerMethod === 'city' ? place.method : prayerMethod)}; Asr: {madhab}. Verify with your local mosque.</p></>}{practiceSection === 'tools' && <WorshipTools place={place} date={prayerDate} reminders={reminders}/>} {practiceSection === 'dhikr' && <><div className="section-head"><h2>Remembrance</h2></div><DhikrCounter/></>}{practiceSection === 'duas' && <div><div className="section-head"><h2>Qur’anic supplications</h2></div><label className="search"><Search size={18}/><input aria-label="Search supplications" value={duaQuery} onChange={(event) => setDuaQuery(event.target.value)} placeholder="Search supplications"/></label>{duas.filter((dua) => `${dua.title} ${dua.arabic} ${dua.meaning} ${dua.source}`.toLocaleLowerCase().includes(duaQuery.trim().toLocaleLowerCase())).map((dua) => <article className="verse dua-card" key={dua.id}><strong>{dua.title}</strong><RecitationText arabic={dua.arabic} roman={dua.transliteration} english={dua.meaning}/><small>{dua.source}</small></article>)}</div>}</section>}
      {page === 'library' && <nav className="library-destinations" aria-label="Library sections">{([
  { id: 'library', label: 'Recordings', Icon: Library, count: local.length }, { id: 'favorites', label: 'Favorites', Icon: Heart, count: local.filter((track) => track.favorite).length },
  { id: 'albums', label: 'Albums', Icon: Disc3, count: new Set(local.map((track) => track.album).filter(Boolean)).size }, { id: 'reciters', label: 'Reciters', Icon: Mic2, count: new Set(local.map((track) => track.artist).filter(Boolean)).size },
  { id: 'playlists', label: 'Playlists', Icon: ListMusic, count: playlists.length }, { id: 'downloads', label: 'Downloads', Icon: Download, count: downloads.length },
  { id: 'recent', label: 'Recent', Icon: Clock3, count: recent.filter((id) => local.some((track) => track.id === id)).length }, { id: 'queue', label: 'Queue', Icon: ListMusic, count: queue.length },
  { id: 'folders', label: 'Folders', Icon: Folder, count: deviceFolders.length }, { id: 'stats', label: 'Insights', Icon: ChartNoAxesColumn, count: null },
] as const).map(({ id, label, Icon, count }) => <button type="button" key={id} aria-current={activeDestination === id ? 'page' : undefined} onClick={() => openDestination(id)}><Icon size={17}/><span>{label}</span>{count !== null && <b aria-label={`${count} ${label}`}><AnimatedNumber value={count}/></b>}</button>)}</nav>}
      {page === 'library' && (activeDestination === 'albums' || activeDestination === 'reciters' || activeDestination === 'favorites' || activeDestination === 'recent') && <Collections key={`${activeDestination}:${initialCollectionGroup ?? ''}`} kind={activeDestination} initialGroup={initialCollectionGroup} tracks={local} recent={recent} playlists={playlists} onPlay={play} onQueue={(track) => enqueue(localQueueEntry(track))} onFavorite={(track) => void toggleFavorite(track)} onPlaylist={(track, playlist) => { if (!playlist.trackIds.includes(track.id)) void updatePlaylist(playlist, [...playlist.trackIds, track.id]); }} onAddToPlaylist={(track) => setPlaylistRequest([track.id])}/ >}
      {page === 'library' && !['albums', 'reciters', 'favorites', 'recent'].includes(activeDestination) && <>
        {!(activeDestination === 'playlists' && playlistDetailOpen) && <PageTitle eyebrow="YOUR COLLECTION" title={activeDestination === 'library' ? 'All recordings' : activeDestination === 'playlists' ? 'Playlists' : activeDestination === 'downloads' ? 'Downloads' : activeDestination === 'queue' ? 'Play queue' : activeDestination === 'folders' ? 'Music folders' : 'Listening insights'} description={activeDestination === 'library' ? 'Recordings saved on this device.' : activeDestination === 'stats' ? 'Listening activity stored on this device.' : 'Your collection, organized on this device.'}/>}
        {activeDestination === 'library' && <><input ref={input} type="file" accept="audio/*" multiple hidden onChange={(e) => { const files = e.currentTarget.files; void importFiles(files); e.currentTarget.value = ''; }}/><button className="import" data-tour="add-audio" disabled={importing} onClick={() => void addDeviceAudio()}><span className="destination-icon"><Plus/></span><span><strong>{importing ? 'Scanning audio…' : androidPlaybackAvailable() ? 'Add device audio' : 'Add recordings'}</strong><small>{androidPlaybackAvailable() ? 'Import audio for offline, background playback' : 'Copy audio files into your library'}</small></span><ArrowRight size={18}/></button>{androidPlaybackAvailable() && <button className="import folder-import" disabled={importing} onClick={() => void addDeviceFolder()}><span className="destination-icon"><Folder/></span><span><strong>Choose a music folder</strong><small>Scan a folder and its subfolders for audio</small></span><ArrowRight size={18}/></button>}{libraryError && <p className="empty" role="alert">{libraryError}</p>}<div className="section-head"><h2>{favoritesOnly ? 'Favorites' : 'Recordings'}</h2><button className="text-button" onClick={() => setFavoritesOnly(!favoritesOnly)} aria-pressed={favoritesOnly}><Heart size={16} aria-hidden="true"/>{favoritesOnly ? 'Show all · ' : 'Favorites · '}<AnimatedNumber value={favoritesOnly ? local.length : local.filter((track) => track.favorite).length}/></button></div><label className="search library-search"><Search size={18}/><input aria-label="Search your recordings" placeholder="Search title, reciter or album" value={libraryQuery} onChange={(event) => setLibraryQuery(event.target.value)}/></label><div className="library-batch"><button className="text-button" aria-pressed={libraryGrid} onClick={() => setLibraryGrid(!libraryGrid)}>{libraryGrid ? 'List view' : 'Grid view'}</button><button className="text-button" onClick={() => { setSelectionMode(!selectionMode); setSelectedRecordings(new Set()); }}>{selectionMode ? 'Done selecting' : 'Select recordings'}</button>{selectionMode && <><button className="text-button" onClick={() => setSelectedRecordings(new Set(libraryGroups.flatMap((group) => group.tracks.map((track) => track.id))))}>Select visible · {libraryGroups.reduce((total, group) => total + group.tracks.length, 0)}</button><button className="text-button" disabled={!selectedRecordings.size || batchBusy} onClick={() => { const selected = local.filter((item) => selectedRecordings.has(item.id)).map(localQueueEntry); setQueue((old) => [...old, ...selected].slice(0, 1000)); setSelectedRecordings(new Set()); }}>Add <AnimatedNumber value={selectedRecordings.size}/> to queue</button><button className="text-button" disabled={!selectedRecordings.size || batchBusy} onClick={() => void favoriteSelection()}>Save favorites · <AnimatedNumber value={selectedRecordings.size}/></button><button className="text-button" disabled={!selectedRecordings.size || batchBusy} onClick={() => setPlaylistRequest(local.filter((item) => selectedRecordings.has(item.id)).map((item) => item.id))}><ListMusic size={16}/> Add to playlist</button></>}</div><div className="library-filters"><ChoiceField label="Sort" value={librarySort} options={[{value: 'recent', label: 'Recently added'}, {value: 'title', label: 'Title'}, {value: 'artist', label: 'Reciter'}, {value: 'album', label: 'Album'}]} onChange={(value) => setLibrarySort(value as LibrarySort)}/><ChoiceField label="Group" value={libraryGroup} options={[{value: 'none', label: 'All recordings'}, {value: 'artist', label: 'Reciter'}, {value: 'album', label: 'Album'}]} onChange={(value) => setLibraryGroup(value as LibraryGroup)}/></div>{libraryGroups.every((group) => group.tracks.length === 0) ? <div className="empty-card"><Headphones size={28}/><strong>{libraryQuery ? 'No matching recordings' : favoritesOnly ? 'No favorites yet' : 'Your listening starts here'}</strong><p>{libraryQuery ? 'Try another search.' : favoritesOnly ? 'Save a recording to see it here.' : 'Choose recordings from your device to listen.'}</p></div> : null}<div className={`track-list${libraryGrid ? ' library-grid' : ''}`}><AnimatePresence initial={false} mode="popLayout">{libraryGroups.map((group) => <motion.section layout={!motionDisabled} key={group.label || 'all'} exit={motionDisabled ? undefined : { opacity: 0 }}>{group.label && <h3 className="library-group">{group.label}</h3>}<AnimatePresence initial={false} mode="popLayout">{group.tracks.map((track) => <motion.div key={track.id} layout={!motionDisabled} initial={false} exit={motionDisabled ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, scale: .93, transition: { duration: .2 } }} transition={{ layout: { duration: motionDisabled ? 0 : .3, ease: [0.22, 1, 0.36, 1] } }}><TrackOptions stacked onPlaylistOpen={() => setPlaylistRequest([track.id])} onRemove={() => void removeTrack(track)} track={{ id: track.id, slug: "", title: recordingTitle(track), primaryArtist: { name: track.artist || "On this device" } }} onPlay={() => play(track)} onQueue={() => enqueue(localQueueEntry(track))} onDownload={() => {}} onFavorite={() => void toggleFavorite(track)} favorite={track.favorite} reportAvailable={false} onPlayNext={() => { setQueue((old) => [localQueueEntry(track), ...old].slice(0, 1000)); notify('Added to play next.'); }} playlists={playlists.map((playlist) => ({ id: playlist.id, title: playlist.name }))} onPlaylist={(id) => { const playlist = playlists.find((item) => item.id === id); if (playlist && !playlist.trackIds.includes(track.id)) void updatePlaylist(playlist, [...playlist.trackIds, track.id]); }}><article className={`track${selectionMode ? ' is-selecting' : ''}`}>{selectionMode && <input type="checkbox" className="library-select" aria-label={`Select ${recordingTitle(track)}`} checked={selectedRecordings.has(track.id)} onChange={(event) => setSelectedRecordings((old) => { const next = new Set(old); if (event.target.checked) next.add(track.id); else next.delete(track.id); return next; })}/>}<button className="track-play" onClick={() => { if (!selectionMode) { play(track); return; } setSelectedRecordings((old) => { const next = new Set(old); if (next.has(track.id)) next.delete(track.id); else next.add(track.id); return next; }); }}><Artwork file={track.blob} localSource={track.artworkPath ? convertFileSrc(track.artworkPath) : null}/><span className="track-text"><strong>{recordingTitle(track)}</strong><small>{track.artist || 'On this device'}{track.album ? ` · ${track.album}` : ''} · {(track.size / 1024 / 1024).toFixed(1)} MB</small></span></button><button className="row-action" aria-label={`Play ${recordingTitle(track)}`} onClick={() => play(track)}><Play size={18}/></button><button className="row-action" onClick={() => void toggleFavorite(track)} aria-label={track.favorite ? `Remove ${recordingTitle(track)} from favorites` : `Add ${recordingTitle(track)} to favorites`} aria-pressed={track.favorite}><Heart size={18} fill={track.favorite ? 'currentColor' : 'none'}/></button></article></TrackOptions></motion.div>)}</AnimatePresence></motion.section>)}</AnimatePresence></div><p className="footnote">Removing an imported recording here does not delete the original file.</p></>}
        {activeDestination === 'folders' && <>{libraryError && <p className="empty" role="alert">{libraryError}</p>}{androidPlaybackAvailable() ? <>{androidPlaybackAvailable() && <section className="device-folders" aria-label="Music folders"><div className="section-head"><h2>Music folders</h2><button className="text-button" disabled={importing} onClick={() => void refreshDeviceLibrary()}>Scan now</button></div><p className="footnote">Folder access stays on this device. New and changed audio appears after a scan.</p>{deviceFolders.map((folder) => <div className="device-folder" key={folder.uri}><span><strong>{folder.name}</strong><small>Included in library scan</small></span><button className="text-button" onClick={() => void removeDeviceFolder(folder)}>Remove</button></div>)}<button className="text-button" disabled={importing} onClick={() => void addDeviceFolder()}>Choose a folder to scan</button></section>}</> : <p className="empty">Folder scanning is available in the Android app.</p>}</>}
        {activeDestination === 'downloads' && <>{libraryError && <p className="empty" role="alert">{libraryError}</p>}<section aria-label="Downloads"><div className="section-head"><h2>Downloads</h2></div><label className="search"><Search size={18}/><input aria-label="Search downloads" value={downloadsQuery} onChange={(event) => setDownloadsQuery(event.target.value)} placeholder="Search downloads"/></label>{downloads.length === 0 && <p className="empty">Downloaded recordings appear here.</p>}<div className="track-list"><AnimatePresence initial={false} mode="popLayout">{downloads.filter((item) => `${item.title} ${item.artist}`.toLocaleLowerCase().includes(downloadsQuery.trim().toLocaleLowerCase())).map((item) => <motion.article layout={!motionDisabled} initial={false} exit={motionDisabled ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, scale: .93, transition: { duration: .2 } }} transition={{ layout: { duration: motionDisabled ? 0 : .3 } }} className="track" key={item.id}><button className="track-play" onClick={() => playDownload(item)}><Artwork url={item.artworkUrl}/><span className="track-text"><strong>{audioTitle(item.title)}</strong><small>{item.artist} · {(item.size / 1024 / 1024).toFixed(1)} MB</small></span><Play size={18}/></button><button className="row-action" onClick={() => enqueue(downloadQueueEntry(item))} aria-label={`Add ${item.title} to queue`}><ListMusic size={18}/></button><button className="row-action" onClick={() => void removeDownloaded(item)} aria-label={`Remove download ${item.title}`}><Trash2 size={18}/></button></motion.article>)}</AnimatePresence></div></section></>}
        {activeDestination === 'playlists' && <>{libraryError && <p className="empty" role="alert">{libraryError}</p>}<section className="local-playlists" aria-label="Local playlists">{!playlistDetailOpen ? <><div className="playlist-overview-heading"><div><p className="eyebrow">YOUR PLAYLISTS</p><h2>Made by you</h2></div><span>{playlists.length} {playlists.length === 1 ? 'playlist' : 'playlists'}</span></div><form className="search playlist-create" onSubmit={(event) => { event.preventDefault(); void createPlaylist(); }}><input aria-label="New playlist name" placeholder="Name a new playlist" maxLength={80} value={playlistName} onChange={(event) => setPlaylistName(event.target.value)}/><button type="submit" disabled={!playlistName.trim()}><Plus size={16}/> Create</button></form>{playlists.length === 0 ? <div className="empty-card playlist-empty"><ListMusic size={24}/><strong>No playlists yet</strong><p>Create a playlist above, then add recordings from your library.</p></div> : <div className="local-playlist-cards" aria-label="Your playlists">{playlists.map((playlist) => <button type="button" key={playlist.id} onClick={() => { setSelectedPlaylist(playlist.id); setPlaylistDetailOpen(true); }}><ArtworkStack tracks={playlist.trackIds.flatMap((id) => { const item = local.find((track) => track.id === id); return item ? [item] : []; })}/><span><strong>{playlist.name}</strong><small>{playlist.trackIds.length} {playlist.trackIds.length === 1 ? 'recording' : 'recordings'}</small></span><ArrowRight size={17}/></button>)}</div>}</> : playlists.filter((playlist) => playlist.id === selectedPlaylist).map((playlist) => <div className="playlist-detail" key={playlist.id}><button className="back playlist-back" onClick={() => setPlaylistDetailOpen(false)}><ArrowLeft size={17}/> All playlists</button><div className="playlist-detail-hero"><ArtworkStack tracks={playlist.trackIds.flatMap((id) => { const item = local.find((track) => track.id === id); return item ? [item] : []; })}/><div><p className="eyebrow">YOUR PLAYLIST</p><h1>{playlist.name}</h1><p>{playlist.trackIds.length} {playlist.trackIds.length === 1 ? 'recording' : 'recordings'}</p></div></div><div className="playlist-detail-actions"><button className="playlist-play" disabled={!playlist.trackIds.some((id) => local.some((item) => item.id === id))} onClick={() => playPlaylist(playlist)}><Play size={17}/> Play playlist</button><button className="text-button" onClick={() => { setSelectionMode(true); setSelectedRecordings(new Set()); openDestination('library'); }}><Plus size={17}/> Add recordings</button><button className="text-button" onClick={() => void renamePlaylist(playlist)}>Rename</button><button className="text-button" onClick={() => void removePlaylist(playlist)}>Delete</button></div><div className="playlist-recordings-heading"><h2>Recordings</h2><span>{playlist.trackIds.length}</span></div>{playlist.trackIds.length === 0 && <div className="empty-card playlist-empty"><ListMusic size={24}/><strong>Nothing here yet</strong><p>Add recordings from your library to start this playlist.</p></div>}<div className="playlist-recordings">{playlist.trackIds.map((id, index) => { const track = local.find((item) => item.id === id); if (!track) return null; return <div className="playlist-recording" key={id}><button className="playlist-recording-main" onClick={() => { const remaining = playlistAfter(playlist.trackIds, index, local).map(localQueueEntry); setQueue(remaining.slice(0, 1000)); play(track); }}><Artwork file={track.blob} localSource={track.artworkPath ? convertFileSrc(track.artworkPath) : null}/><span><strong>{recordingTitle(track)}</strong><small>{track.artist || 'On this device'}</small></span></button><div className="playlist-recording-actions"><button aria-label={`Move ${recordingTitle(track)} up`} disabled={index === 0} onClick={() => { const ids = [...playlist.trackIds]; [ids[index - 1], ids[index]] = [ids[index]!, ids[index - 1]!]; void updatePlaylist(playlist, ids); }}><ChevronUp size={18}/></button><button aria-label={`Move ${recordingTitle(track)} down`} disabled={index === playlist.trackIds.length - 1} onClick={() => { const ids = [...playlist.trackIds]; [ids[index + 1], ids[index]] = [ids[index]!, ids[index + 1]!]; void updatePlaylist(playlist, ids); }}><ChevronDown size={18}/></button><button aria-label={`Remove ${recordingTitle(track)} from playlist`} onClick={() => void updatePlaylist(playlist, playlist.trackIds.filter((trackId) => trackId !== id))}><X size={18}/></button></div></div>; })}</div></div>)}</section></>}
        {activeDestination === 'queue' && <><section className="queue-list" aria-label="Play queue"><div className="queue-overview"><div><p className="eyebrow">UP NEXT</p><strong>{queue.length} {queue.length === 1 ? 'recording' : 'recordings'}</strong></div><button className="text-button" disabled={queue.length < 2} onClick={shuffleQueue}><Shuffle size={16}/> Shuffle</button></div><label className="search"><Search size={18}/><input aria-label="Search queue" value={queueQuery} onChange={(event) => setQueueQuery(event.target.value)} placeholder="Search queue"/></label>{queue.length === 0 ? <div className="empty-card queue-empty"><ListMusic size={24}/><strong>Your queue is empty</strong><p>Add recordings to queue from your library or recording options.</p></div> : <div className="queue-cards">{queue.map((entry, index) => ({ entry, index })).filter(({ entry }) => `${audioTitle(entry.title)} ${entry.artist}`.toLocaleLowerCase().includes(queueQuery.trim().toLocaleLowerCase())).map(({ entry, index }) => { const localTrack = entry.kind === 'local' ? local.find((item) => item.id === entry.id) : undefined; return <div className="queue-card" key={`${entry.id}-${index}`}><button className="queue-card-main" onClick={() => void playQueueEntry(entry)}><Artwork file={localTrack?.blob} localSource={localTrack?.artworkPath ? convertFileSrc(localTrack.artworkPath) : null} url={entry.artworkUrl}/><span><strong>{audioTitle(entry.title)}</strong><small>{entry.artist}</small></span></button><div className="queue-card-actions"><button onClick={() => moveQueue(index, -1)} disabled={index === 0} aria-label={`Move ${audioTitle(entry.title)} up`}><ChevronUp size={18}/></button><button onClick={() => moveQueue(index, 1)} disabled={index === queue.length - 1} aria-label={`Move ${audioTitle(entry.title)} down`}><ChevronDown size={18}/></button><button onClick={() => setQueue((old) => old.filter((_, i) => i !== index))} aria-label={`Remove ${audioTitle(entry.title)} from queue`}><X size={18}/></button></div></div>; })}{queueQuery && !queue.some((entry) => `${audioTitle(entry.title)} ${entry.artist}`.toLocaleLowerCase().includes(queueQuery.trim().toLocaleLowerCase())) && <p className="empty">No recordings match your search.</p>}</div>}{queue.length > 0 && <button className="text-button queue-clear" onClick={() => { void confirmAction('Clear the play queue?').then((confirmed) => { if (confirmed) { setQueue([]); notify('Queue cleared.'); } }); }}><Trash2 size={16}/> Clear queue</button>}</section><QueueSnapshots queue={queue} onRestore={setQueue} onStorageError={() => setListeningStorageError(true)}/></>}
        {activeDestination === 'stats' && <><ListeningInsights stats={stats} library={local} onPlay={(id) => void playStat(id)} onBrowse={() => openDestination('library')}/>{stats.length > 0 && <button className="text-button insights-clear" onClick={() => { void confirmAction('Clear local listening insights?').then((confirmed) => { if (confirmed) { statsTracker.current.clear(); notify('Listening insights cleared.'); } }); }}>Clear insights</button>}</>}
        {listeningStorageError && <p className="empty" role="alert">Could not save listening data on this device.</p>}
      </>}

      </React.Suspense>
    </main>
    <AnimatePresence initial={false}>{playing && <motion.div key="mini-player" className="mini" style={playerArtworkStyle} onTouchStart={(event) => { if (event.touches.length === 1) miniTouch.current = { x: event.touches[0]!.clientX, y: event.touches[0]!.clientY }; }} onTouchCancel={() => { miniTouch.current = null; }} onTouchEnd={(event) => { const start = miniTouch.current; miniTouch.current = null; const end = event.changedTouches[0]; if (!start || !end) return; const action = playerSwipe(end.clientX - start.x, end.clientY - start.y); if (!action) return; suppressMiniClick.current = true; window.setTimeout(() => { suppressMiniClick.current = false; }, 400); if (action === 'open') setPlayerExpanded(true); else if (action === 'close') closePlayer(); else if (action === 'next') advancePlayback(true); else playNeighbor(-1); }} onClickCapture={(event) => { if (suppressMiniClick.current) { suppressMiniClick.current = false; event.preventDefault(); event.stopPropagation(); } }} initial={motionDisabled ? false : { y: 180 }} animate={{ y: 0 }} exit={{ y: motionDisabled ? 0 : 180, pointerEvents: 'none' }} transition={{ duration: motionDisabled ? 0 : .65, ease: [0.22, 1, 0.36, 1] }}>
      {appSettings.powerMode !== 'power-saver' && <ArtworkBackdrop file={playing.artworkFile} url={playing.artworkUrl} localSource={playing.localArtworkUrl} className="mini-artwork-backdrop"/>}
      <button className="mini-details" onClick={() => setPlayerExpanded(true)} aria-label={`Open full player: ${audioTitle(playing.name)}`} aria-expanded={playerExpanded}><Artwork className="mini-icon" file={playing.artworkFile} url={playing.artworkUrl} localSource={playing.localArtworkUrl}/><span className="mini-copy"><strong>{audioTitle(playing.name)}</strong><small>{audioError || playing.subtitle}</small></span></button>
      {playingLocal && <button className="icon-button compact-player-action" aria-label={playingLocal.favorite ? 'Remove from favorites' : 'Add to favorites'} aria-pressed={playingLocal.favorite} onClick={() => void toggleFavorite(playingLocal)}><Heart size={18} fill={playingLocal.favorite ? 'currentColor' : 'none'}/></button>}
      {nativeActive && (castEligible || castConnected) && <button className={`icon-button compact-player-action${castConnected ? ' is-active' : ''}`} aria-label="Cast to a device" onClick={() => void openCastPicker()}><Cast size={18}/></button>}
      <button className="icon-button mini-play" aria-label={isPlaying ? 'Pause' : 'Play'} onClick={togglePlayback}>{isPlaying ? <Pause size={19} fill="currentColor"/> : <Play size={19} fill="currentColor"/>}</button>
      <button className="icon-button mini-next" aria-label="Next recording" onClick={() => advancePlayback(true)}><SkipForward size={18}/></button>
      {Number.isFinite(duration) && duration > 0 && <span className="mini-progress" aria-hidden="true"><span style={{ width: `${Math.min(100, Math.max(0, (Number.isFinite(position) ? position : 0) / duration * 100))}%` }}/></span>}
    </motion.div>}</AnimatePresence>
    <AnimatePresence initial={false}>{playing && playerExpanded && <motion.section key="full-player" className="player-expanded" style={playerArtworkStyle} aria-label="Now playing" role="dialog" aria-modal="true" initial={motionDisabled ? false : { y: '100%' }} animate={{ y: '0%' }} exit={{ y: motionDisabled ? '0%' : '100%', pointerEvents: 'none' }} transition={{ duration: motionDisabled ? 0 : .6, ease: [0.22, 1, 0.36, 1] }}>
      {appSettings.powerMode !== 'power-saver' && <ArtworkBackdrop file={playing.artworkFile} url={playing.artworkUrl} localSource={playing.localArtworkUrl} className="player-sheet-backdrop"/>}
      <div className="player-sheet-content">
        <header className="player-sheet-header" onTouchStart={(event) => { if (event.touches.length === 1 && event.target instanceof Element && !event.target.closest('button')) sheetTouch.current = { x: event.touches[0]!.clientX, y: event.touches[0]!.clientY }; }} onTouchCancel={() => { sheetTouch.current = null; }} onTouchEnd={(event) => { const start = sheetTouch.current; sheetTouch.current = null; const end = event.changedTouches[0]; if (start && end && dismissPlayerSwipe(end.clientX - start.x, end.clientY - start.y)) setPlayerExpanded(false); }}><button className="icon-button" aria-label="Close player" onClick={() => setPlayerExpanded(false)}><ChevronDown/></button><div><p className="eyebrow">NOW PLAYING</p><strong>{castConnected ? 'Casting' : engine.current === 'native' ? 'Android player' : 'On this device'}</strong></div><button className="icon-button" aria-label="Close playback" onClick={closePlayer}><X/></button></header>
        <div className="player-primary"><div className="player-identity" data-playing={isPlaying}><Artwork className="player-cover" file={playing.artworkFile} url={playing.artworkUrl} localSource={playing.localArtworkUrl}/><div><h2>{audioTitle(playing.name)}</h2><p>{playing.subtitle}</p>{audioError && <small className="player-status" role="status">{audioError}</small>}</div></div>
        <div className="player-seek"><div><span>{clock(position)}</span><span>{duration ? clock(duration) : '—:—'}</span></div><RangeControl aria-label="Playback position" min={0} max={duration || 1} step={1} value={Math.min(position, duration || 1)} disabled={!duration} onChange={(event) => seekTo(Number(event.target.value))}/></div>
        <div className="player-transport">
          <button className={`player-mode${playerSettings.shuffle ? ' selected' : ''}`} aria-label="Shuffle" aria-pressed={playerSettings.shuffle} onClick={toggleShuffle}><Shuffle size={19}/><small>Shuffle</small></button>
          <button className="icon-button" aria-label="Previous recording" onClick={() => playNeighbor(-1)}><SkipBack/></button>
          <button className="player-play" aria-label={isPlaying ? 'Pause' : 'Play'} onClick={togglePlayback}>{isPlaying ? <Pause size={24} fill="currentColor"/> : <Play size={24} fill="currentColor"/>}</button>
          <button className="icon-button" aria-label="Next recording" onClick={() => advancePlayback(true)}><SkipForward/></button>
          <button className={`player-mode${playerSettings.repeatMode !== 'off' ? ' selected' : ''}`} aria-label={`Repeat ${playerSettings.repeatMode}`} aria-pressed={playerSettings.repeatMode !== 'off'} onClick={cycleRepeat}><Repeat2 size={19}/><small>{playerSettings.repeatMode === 'one' ? 'Repeat one' : 'Repeat'}</small></button>
        </div>
        <div className="player-quick-tools">
          {playingLocal && <button className={`player-tool${playingLocal.favorite ? ' selected' : ''}`} onClick={() => void toggleFavorite(playingLocal)}><Heart size={18} fill={playingLocal.favorite ? 'currentColor' : 'none'}/><span>Favorite</span></button>}
          <button className={`player-tool${equalizerOpen ? ' selected' : ''}`} aria-haspopup="dialog" aria-expanded={equalizerOpen} onClick={() => setEqualizerOpen(true)}><AudioLines size={18}/><span>Equalizer</span></button>
          <button className={`player-tool${playerTab === 'queue' ? ' selected' : ''}`} aria-pressed={playerTab === 'queue'} onClick={() => setPlayerTab('queue')}><ListMusic size={18}/><span>Queue · <AnimatedNumber value={queue.length}/></span></button>
          <button className="player-tool" onClick={() => { const speeds = [.5, .75, 1, 1.25, 1.5, 1.75, 2]; const index = speeds.indexOf(playerSettings.speed); updatePlayerSettings({ ...playerSettings, speed: speeds[(index + 1 + speeds.length) % speeds.length]! }); }}><Gauge size={18}/><span>{playerSettings.speed.toFixed(2).replace(/0+$/, '').replace(/\.$/, '')}×</span></button>
          {nativeActive && <>{(castEligible || castConnected) && <button className={`player-tool${castConnected ? ' selected' : ''}`} onClick={() => void openCastPicker()}><Cast size={18}/><span>{castConnected ? 'Casting' : 'Cast'}</span></button>}<button className="player-tool" onClick={() => void openOutputPicker()}><Radio size={18}/><span>Output</span></button></>}
          {nativeActive && <button className="player-tool" onClick={enterPictureInPicture}><Maximize2 size={18}/><span>Picture-in-picture</span></button>}
          <button className="player-tool" onClick={openZen}><Zap size={18}/><span>Zen mode</span></button>
        </div>
        {playerNotice && <p className="player-notice" role="status">{playerNotice}<button className="text-button" onClick={() => setPlayerNotice('')}>Dismiss</button></p>}

        </div><div className="player-side">
        <div className="player-tabs" role="tablist" aria-label="Player panels">{([{ id: 'lyrics', label: 'Lyrics' }, { id: 'queue', label: 'Queue' }] as const).map((tab) => <button key={tab.id} type="button" role="tab" aria-selected={playerTab === tab.id} onClick={() => setPlayerTab(tab.id)}>{tab.label}{tab.id === 'queue' && <> (<AnimatedNumber value={queue.length}/>)</>}</button>)}</div>
        {playerTab === 'lyrics' && <div className="player-panel-enter"><React.Suspense fallback={<p className="footnote">Loading lyrics…</p>}><LyricsPanel key={playing.id} lyrics={playing.lyrics} catalogLyrics={playing.catalogLyrics} elapsed={position} duration={duration} playing={isPlaying} speed={playerSettings.speed} powerMode={appSettings.powerMode} onSeek={seekTo} isCatalog={playing.id.startsWith('catalog:')} loading={lyricsLoad?.id === playing.id && lyricsLoad.status === 'loading'} loadError={lyricsLoad?.id === playing.id && lyricsLoad.status === 'error'} onRetry={() => setLyricsRetry((value) => value + 1)}/></React.Suspense></div>}
        {playerTab === 'queue' && <section className="player-queue player-panel-enter" aria-label="Up next">
          <header className="tool-panel-head"><div><p className="eyebrow">UP NEXT</p><strong><AnimatedNumber value={queue.length}/> {queue.length === 1 ? 'recording' : 'recordings'}</strong></div><div className="queue-header-actions"><button className="text-button" onClick={shuffleQueue} disabled={queue.length < 2}><Shuffle size={16}/> Shuffle</button><button className="text-button" onClick={() => setQueue([])} disabled={!queue.length}>Clear</button></div></header>
          {queue.length > 1 && <div className="queue-sort-actions"><span>Sort queue</span><button className="text-button" onClick={() => setQueue((old) => [...old].sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base', numeric: true })))}>Title</button><button className="text-button" onClick={() => setQueue((old) => [...old].sort((a, b) => a.artist.localeCompare(b.artist, undefined, { sensitivity: 'base', numeric: true })))}>Reciter</button></div>}
          <div className="player-queue-items"><AnimatePresence initial={false}>{queue.map((entry, index) => { const localTrack = entry.kind === 'local' ? local.find((track) => track.id === entry.id) : undefined; return <motion.div layout={!motionDisabled} initial={motionDisabled ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={motionDisabled ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, scale: .98, transition: { duration: .15 } }} transition={{ layout: { duration: motionDisabled ? 0 : .3, ease: [0.22, 1, 0.36, 1] }, opacity: { duration: motionDisabled ? 0 : .2 }, y: { duration: motionDisabled ? 0 : .25 } }} className="queue-row player-queue-row" key={queueKeys[index]}><Artwork className="queue-cover" file={localTrack?.blob} localSource={localTrack?.artworkPath ? convertFileSrc(localTrack.artworkPath) : null} url={entry.artworkUrl}/><button className="queue-track" onClick={() => void playQueueEntry(entry)}><strong>{audioTitle(entry.title)}</strong><small>{entry.artist}</small></button><div className="queue-row-actions"><button onClick={() => moveQueue(index, -1)} disabled={index === 0} aria-label={`Move ${audioTitle(entry.title)} up`}><ChevronUp size={18}/></button><button onClick={() => moveQueue(index, 1)} disabled={index === queue.length - 1} aria-label={`Move ${audioTitle(entry.title)} down`}><ChevronDown size={18}/></button><button onClick={() => setQueue((old) => old.filter((_, i) => i !== index))} aria-label={`Remove ${audioTitle(entry.title)} from queue`}><X size={18}/></button></div></motion.div>; })}</AnimatePresence></div>
          {queue.length === 0 && <p className="footnote">Add recordings from your library to build a queue.</p>}
        </section>}
        <section className="visualizer-panel"><header className="tool-panel-head"><div><p className="eyebrow">VISUALIZER</p><strong>Audio visualizer</strong><small>{castConnected ? 'Unavailable while casting' : nativeActive ? 'Reacts to the current device playback session' : 'Reacts to the audio output · no microphone'}</small></div><button className="text-button" onClick={() => setVisualizerOpen(!visualizerOpen)}>{visualizerOpen ? 'Hide' : 'Show'}</button></header>{visualizerOpen && <>{nativeActive && !castConnected && <><p className="footnote">Android requires microphone permission to analyze playback audio. IslamicLib uses it only for this visualization, not to record your microphone.</p><button className="text-button" disabled={visualizationBusy} onClick={() => nativeVisualization ? setNativeVisualization(false) : void enableNativeVisualization()}>{visualizationBusy ? 'Requesting permission…' : nativeVisualization ? 'Disable playback visualization' : 'Enable playback visualization'}</button>{visualizationError && <p role="alert">{visualizationError}</p>}</>}<div className="visualizer-settings"><ChoiceField label="Style" value={playerSettings.visualizerMode} options={['Spectrum', 'Mirror', 'Waveform', 'Halo', 'Nebula', 'NCS'].map((mode) => ({ value: mode, label: mode }))} onChange={(value) => updatePlayerSettings({ ...playerSettings, visualizerMode: value as PlayerPreferences['visualizerMode'] })}/><ChoiceField label="Frame rate" value={String(effectiveVisualizerFps(playerSettings.visualizerFps, displayHz))} options={[{value: 'auto', label: `Auto · display refresh (${displayHz} Hz)`}, ...fpsOptionsForDisplay(displayHz)]} onChange={(value) => updatePlayerSettings({ ...playerSettings, visualizerFps: value === 'auto' ? 'auto' : Number(value) as PlayerPreferences['visualizerFps'] })}/></div><React.Suspense fallback={null}><MobileVisualizer key={playing.id} mode={playerSettings.visualizerMode} fps={effectiveVisualizerFps(playerSettings.visualizerFps, displayHz)} playing={isPlaying} native={nativeActive} nativeCapture={nativeVisualization && !castConnected} onCaptureError={setVisualizationError} powerMode={appSettings.powerMode}/></React.Suspense></>}</section>
        {nativeActive && !castConnected && <SleepTimer/>}
        </div>
      </div>
    </motion.section>}</AnimatePresence>
    <EqualizerDialog open={Boolean(playing && playerExpanded && equalizerOpen)} onClose={() => setEqualizerOpen(false)} settings={playerSettings} onChange={updatePlayerSettings} disabled={castConnected} powerSaver={appSettings.powerMode === 'power-saver'} note={nativeActive ? 'Android Media3 effects · local playback' : 'Web Audio filters · local in-app playback'}/>
    <AnimatePresence>{zenMode && playing && <motion.section key="zen" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, pointerEvents: 'none' }} transition={{ duration: motionDisabled ? 0 : .3 }} className="zen-mode" ref={zenRef} tabIndex={-1} style={playerArtworkStyle} role="dialog" aria-modal="true" aria-label="Zen mode">
      {appSettings.powerMode !== 'power-saver' && <ArtworkBackdrop file={playing.artworkFile} url={playing.artworkUrl} localSource={playing.localArtworkUrl} className="zen-backdrop"/>}
      <header><div className="zen-header-label"><span className="zen-header-icon"><MoonStar size={17} aria-hidden="true"/></span><span><span className="eyebrow">ZEN MODE</span><small>Now playing</small></span></div><button className="icon-button" aria-label="Close Zen mode" onClick={() => setZenMode(false)}><X/></button></header>
      <div className="zen-content" data-playing={isPlaying}><Artwork className="zen-cover" file={playing.artworkFile} url={playing.artworkUrl} localSource={playing.localArtworkUrl}/><div className="zen-identity"><h1>{audioTitle(playing.name)}</h1><p>{playing.subtitle}</p>{audioError && <p className="zen-error" role="status">{audioError}</p>}</div><React.Suspense fallback={null}><MobileVisualizer key={playing.id} mode={playerSettings.visualizerMode} fps={30} playing={isPlaying} native={nativeActive} nativeCapture={nativeVisualization && !castConnected} onCaptureError={setVisualizationError} powerMode={appSettings.powerMode}/></React.Suspense>
        <div className="player-seek"><div><span>{clock(position)}</span><span>{duration ? clock(duration) : '—:—'}</span></div><RangeControl aria-label="Playback position" min={0} max={duration || 1} step={1} value={Math.min(position, duration || 1)} disabled={!duration} onChange={(event) => seekTo(Number(event.target.value))}/></div>
        <div className="zen-transport"><button className="icon-button" aria-label="Previous recording" onClick={() => playNeighbor(-1)}><SkipBack/></button><button className="player-play" aria-label={isPlaying ? 'Pause' : 'Play'} onClick={togglePlayback}>{isPlaying ? <Pause size={26} fill="currentColor"/> : <Play size={26} fill="currentColor"/>}</button><button className="icon-button" aria-label="Next recording" onClick={() => advancePlayback(true)}><SkipForward/></button></div>
        <div className="zen-actions"><button className="text-button" onClick={() => { setZenMode(false); setPlayerExpanded(true); setPlayerTab('queue'); }}><ListMusic size={17}/> Queue · <AnimatedNumber value={queue.length}/></button>{nativeActive && <button className="text-button" onClick={enterPictureInPicture}><Maximize2 size={17}/> Picture-in-picture</button>}</div>
      </div>
    </motion.section>}</AnimatePresence>
    <audio ref={audio} onTimeUpdate={(event) => { if (engine.current === 'web') { setPosition(event.currentTarget.currentTime || 0); persistWebPlayback(); } }} onSeeked={() => persistWebPlayback(true)} onDurationChange={(event) => { if (engine.current === 'web') setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0); }} onPlay={() => { if (engine.current === 'web') { if (playing) notify(`Playing ${audioTitle(playing.name)}.`, 'info'); setIsPlaying(true); rememberPlayback(); startHistory(); startStats(); } }} onPause={() => { if (engine.current === 'web') { persistWebPlayback(true); setIsPlaying(false); historyTracker.current.pause(); statsTracker.current.pause(); } }} onEnded={() => { if (engine.current !== 'web') return; historyTracker.current.finish(true); statsTracker.current.finish(true); setIsPlaying(false); advancePlayback(); }} onError={() => { if (engine.current === 'web' && playing) { setIsPlaying(false); setAudioError('Audio could not be played.'); } }}/>
    <nav className="nav" data-tour="navigation" aria-label="Main navigation">{tabs.map(({id, label, Icon}) => <button key={id} data-tour={`nav-${id}`} onClick={() => go(id)} aria-current={page === id ? 'page' : undefined}><span><Icon size={21}/>{id === 'library' && local.length > 0 && <b className="nav-count" aria-label={`${local.length} recordings`}>{local.length > 999 ? '999+' : local.length}</b>}</span><small>{destinationLabelKey[id] ? t(destinationLabelKey[id]!, appSettings.language) : label}</small></button>)}</nav>
    {playlistRequest && <PlaylistPicker playlists={playlists} count={playlistRequest.length} onClose={() => setPlaylistRequest(null)} onSelect={async (id) => { const playlist = playlists.find((item) => item.id === id); if (!playlist) throw Error('Playlist unavailable'); const trackIds = [...new Set([...playlist.trackIds, ...playlistRequest])]; await savePlaylist({ ...playlist, trackIds }); setPlaylists((old) => old.map((item) => item.id === id ? { ...item, trackIds } : item)); setSelectedPlaylist(id); notify(trackIds.length === playlist.trackIds.length ? 'Recordings are already in this playlist.' : 'Added to playlist.'); }} onCreate={async (name) => { const playlist: LocalPlaylist = { id: crypto.randomUUID(), name, trackIds: [...new Set(playlistRequest)], createdAt: Date.now() }; await savePlaylist(playlist); setPlaylists((old) => [...old, playlist]); setSelectedPlaylist(playlist.id); notify('Playlist created and recordings added.'); }}/>}
    <FeedbackHost hasPlayer={Boolean(playing)} expanded={playerExpanded || zenMode}/>
    <CommandPalette open={commandOpen} destinations={appDestinations} tracks={local} onClose={() => setCommandOpen(false)} onNavigate={(id) => openDestination(id as Destination)} onPlay={play}/>
    <Welcome open={welcomeOpen} onSkip={finishWelcome} onTour={() => { finishWelcome(); setGuideOpen(true); }} onLogin={() => { finishWelcome(); openDestination('account'); }} onSupport={() => { finishWelcome(); go('support'); }}/>{guideOpen && <QuickGuide open={guideOpen} onClose={closeGuide} onNavigate={(section) => { if (section === 'practice') setPracticeSection('prayer'); go(section); }}/>}{shortcutGuideOpen && <ShortcutGuide open={shortcutGuideOpen} onClose={() => setShortcutGuideOpen(false)}/>}
  </div></LocalizedTree>;
}
function clock(seconds: number) { const whole = Math.max(0, Math.floor(seconds)); return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`; }
function nativeQueueEntry(id: string, title: string, artist: string, artworkUrl?: string): QueueEntry {
  const catalog = /^catalog:(.+)$/.exec(id);
  if (catalog) return { id, kind: 'catalog', slug: catalog[1], title, artist, artworkUrl };
  const download = /^download:(.+)$/.exec(id);
  if (download) return { id, kind: 'download', title, artist, artworkUrl };
  const quranDownload = /^quran-full:(.+)$/.exec(id);
  if (quranDownload) return { id, kind: 'quran-download', title, artist, artworkUrl };
  const verse = /^quran:(\d+):(\d+)(?::([^:]+))?$/.exec(id);
  if (verse) return { id, kind: 'quran', title, artist, artworkUrl, surah: Number(verse[1]), verse: Number(verse[2]), reciter: verse[3] };
  return { id, kind: 'local', title, artist, artworkUrl };
}
const destinationLabelKey: Partial<Record<Destination, string>> = {
  home: navLabelKey.home, discover: navLabelKey.online, quran: navLabelKey.quran, practice: navLabelKey.worship,
  library: navLabelKey.library, albums: navLabelKey.albums, reciters: navLabelKey.reciters, playlists: navLabelKey.playlists,
  favorites: navLabelKey.favorites, recent: navLabelKey.recent, queue: navLabelKey.queue, folders: navLabelKey.folders,
  stats: navLabelKey.stats, downloads: navLabelKey.downloads, account: navLabelKey.account, settings: navLabelKey.settings,
};
function PageTitle({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) { return <LocalizedTree language={useMobileLanguage()}><div className="page-title"><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p>{description}</p></div></LocalizedTree>; }

createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>);
