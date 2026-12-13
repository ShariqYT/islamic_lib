import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { convertFileSrc, invoke, isTauri } from '@tauri-apps/api/core';
import { ArrowLeft, ArrowRight, BookOpen, Compass, Download, Headphones, Heart, Home, Library, ListMusic, MoonStar, Pause, Play, Plus, Search, ChevronUp, ChevronDown, Settings2, SkipBack, SkipForward, Trash2, X } from 'lucide-react';
import surahs from '../../mobile-rn/src/assets/quran-surahs.json';
import { duas } from '../../desktop/src/data/duas';
import { getSurah, recitationUrl, quranReciters, quranTranslationLanguages, type QuranReciterId, type QuranTranslationCode, type Surah } from '../../desktop/src/services/quran';
import { computePrayerTimes, prayerPlaces, prayerNames, prayerLabels, prayerMethods, type PrayerMethodId, type AsrMadhab } from '../../desktop/src/services/worship';
import { listRecordings, saveRecording, removeRecording, setRecordingFavorite, listPlaylists, savePlaylist, deletePlaylist, listDownloads, saveDownload, removeDownloadRecord, type OfflineDownload, type LocalPlaylist, type LocalRecording } from './library';
import { Artwork } from './artwork';
import { QuranLibraryTools, VerseTafsir, useQuranTools } from './quran-tools';
import { WorshipTools } from './worship-tools';
import { Discovery } from './discovery';
import { CatalogDetail, type DetailTarget } from './catalog-detail';
import { AccountFavorites } from './account-favorites';
import { AccountPlaylists } from './account-playlists';
import { AccountSettings } from './account-settings';
import { AccountPlayerState } from './account-player-state';
import { readPreferences, savePreferences } from './preferences';
import { browseRecordings, recordingTitle, type LibraryGroup, type LibrarySort } from './library-browse';
import { addRecent, readQueue, readRecent, saveQueue, saveRecent } from './listening-state';
import { createAccountHistoryTracker } from './account-history';
import { SleepTimer } from './sleep-timer';
import { ListeningStats, loadStats } from './listening-stats';
import { useReminders } from './reminders';
import { androidPlaybackAvailable, listenNative, playNative, pauseNative, resumeNative, stopNative, nativeStatus, seekNative, openEqualizerNative, type NativePlaybackEvent } from './native-player';
import { themes } from '../../desktop/src/lib/themes';
import type { ThemeId } from '../../desktop/src/types';
import { configureAndroidShell } from './native-shell';
import quranFont from '../../mobile-rn/assets/fonts/AmiriQuran-Regular.ttf';
import '@fontsource-variable/inter';
import './themes.css';
import './style.css';

type Page = 'home' | 'discover' | 'quran' | 'practice' | 'library';
type CatalogTrack = { id: string; slug: string; title: string; primaryArtist?: { name?: string }; artworkUrl?: string | null; downloadAllowed?: boolean };
type CatalogResult = { items?: CatalogTrack[]; pages?: number };
type LocalTrack = { id: string; name: string; url: string; subtitle: string; artworkFile?: Blob; artworkUrl?: string | null; nativeUri?: string; catalogId?: string };
const tabs: { id: Page; label: string; Icon: typeof Home }[] = [
  { id: 'home', label: 'Home', Icon: Home }, { id: 'discover', label: 'Discover', Icon: Compass },
  { id: 'quran', label: "Qur'an", Icon: BookOpen }, { id: 'practice', label: 'Practice', Icon: MoonStar },
  { id: 'library', label: 'Library', Icon: Library },
];

const fontStyle = `@font-face { font-family: IslamicLibQuran; src: url(${quranFont}) format('truetype'); font-display: swap; }`;

configureAndroidShell(isTauri(), navigator.userAgent);

function App() {
  const quranTools = useQuranTools();
  const reminders = useReminders();
  const [preferences] = useState(readPreferences);
  const [preferencesError, setPreferencesError] = useState(false);
  const [targetVerse, setTargetVerse] = useState<number | null>(null);
  const [page, setPage] = useState<Page>('home');
  const [query, setQuery] = useState('');
  const [tracks, setTracks] = useState<CatalogTrack[]>([]);
  const [catalogError, setCatalogError] = useState('');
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
  const [chapterError, setChapterError] = useState('');
  const [chapterLoading, setChapterLoading] = useState(false);
  const [playlists, setPlaylists] = useState<LocalPlaylist[]>([]);
  const [selectedPlaylist, setSelectedPlaylist] = useState('');
  const [playlistName, setPlaylistName] = useState('');
  const [downloads, setDownloads] = useState<OfflineDownload[]>([]);
  const [downloadStatus, setDownloadStatus] = useState('');
  const [local, setLocal] = useState<LocalRecording[]>([]);
  const [libraryError, setLibraryError] = useState('');
  const [importing, setImporting] = useState(false);
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [libraryQuery, setLibraryQuery] = useState('');
  const [librarySort, setLibrarySort] = useState<LibrarySort>('recent');
  const [libraryGroup, setLibraryGroup] = useState<LibraryGroup>('none');
  const [playing, setPlaying] = useState<LocalTrack | null>(null);
  const [queue, setQueue] = useState<string[]>(readQueue);
  const [recent, setRecent] = useState<string[]>(readRecent);
  const [recentOpen, setRecentOpen] = useState(false);
  const [statsOpen, setStatsOpen] = useState(false);
  const [stats, setStats] = useState(loadStats);
  const [listeningStorageError, setListeningStorageError] = useState(false);
  const [queueOpen, setQueueOpen] = useState(false);
  const [quranPlayback, setQuranPlayback] = useState<{ surah: Surah; reciter: QuranReciterId } | null>(null);
  const [nativeReady, setNativeReady] = useState<'loading' | 'ready' | 'unavailable'>(() => androidPlaybackAvailable() ? 'loading' : 'unavailable');
  const [isPlaying, setIsPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playerExpanded, setPlayerExpanded] = useState(false);
  const [city, setCity] = useState(preferences.city);
  const [prayerMethod, setPrayerMethod] = useState(preferences.prayerMethod);
  const [madhab, setMadhab] = useState<AsrMadhab>(preferences.madhab);
  const [theme, setTheme] = useState<ThemeId>(preferences.theme);
  const [prayerDate, setPrayerDate] = useState(() => new Date());
  const [duasOpen, setDuasOpen] = useState(false);
  const [count, setCount] = useState(0);
  const [more, setMore] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const audio = useRef<HTMLAudioElement>(null);
  const playbackUrl = useRef<string | null>(null);
  const nativePlayingId = useRef('');
  const engine = useRef<'web' | 'native' | 'none'>('none');
  const playerOperations = useRef<Promise<void>>(Promise.resolve());
  const statsTracker = useRef(new ListeningStats((items, saved) => { setStats(items); if (!saved) setListeningStorageError(true); }));
  const historyTracker = useRef(createAccountHistoryTracker(() => setHistorySyncError(true)));
  const historyAccepting = useRef(false);
  const playerGeneration = useRef(0);
  const recordedPlaying = useRef<string | null>(null);
  const seekGeneration = useRef(0);
  const onNativeEvent = useRef<(event: NativePlaybackEvent) => void>(() => {});
  const catalogGeneration = useRef(0);
  const chapterGeneration = useRef(0);
  useEffect(() => { if (!saveQueue(queue)) setListeningStorageError(true); }, [queue]);
  useEffect(() => { if (!saveRecent(recent)) setListeningStorageError(true); }, [recent]);
  useEffect(() => { setPreferencesError(!savePreferences({ city, translation, reciter, theme, prayerMethod, madhab })); }, [city, translation, reciter, theme, prayerMethod, madhab]);
  useEffect(() => { document.documentElement.dataset.theme = theme; }, [theme]);
  useEffect(() => () => { if (playbackUrl.current) URL.revokeObjectURL(playbackUrl.current); }, []);
  useEffect(() => { let active = true; void listRecordings().then((items) => { if (active) setLocal(items); }).catch(() => { if (active) setLibraryError('Your library could not be opened.'); }); return () => { active = false; }; }, []);

  useEffect(() => { let active = true; void listPlaylists().then((items) => { if (active) setPlaylists(items); }).catch(() => { if (active) setLibraryError('Your playlists could not be opened.'); }); return () => { active = false; }; }, []);

  useEffect(() => { let active = true; void listDownloads().then((items) => { if (active) setDownloads(items); }).catch(() => { if (active) setLibraryError('Your downloads could not be opened.'); }); return () => { active = false; }; }, []);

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

  async function signIn(event: React.FormEvent) {
    event.preventDefault();
    if (!isTauri()) { setAccountError('Account sign-in is only available in the installed app.'); return; }
    setAccountBusy(true); setAccountError('');
    try { await invoke('account_sign_in', { email, password }); setPassword(''); historyAccepting.current = true; setHistorySyncError(false); setSignedIn(true); }
    catch (error) { setPassword(''); setAccountError(String(error)); }
    finally { setAccountBusy(false); }
  }
  async function signOut() {
    setAccountBusy(true); setAccountError('');
    try { historyAccepting.current = false; historyTracker.current.finish(); await historyTracker.current.flush(); await invoke('account_sign_out'); setSignedIn(false); setLastCatalogTrack(null); if (playing?.id.startsWith('catalog:')) { audio.current?.pause(); setPlaying(null); } }
    catch { historyAccepting.current = true; setAccountError('Could not sign out.'); }
    finally { setAccountBusy(false); }
  }
  async function playCatalog(track: CatalogTrack) {
    if (!signedIn) { setAccountError('Sign in to listen to this recording.'); return; }
    setAccountBusy(true); setAccountError('');
    try {
      const url = await invoke<string>('account_media_url', { slug: track.slug });
      if (playbackUrl.current) URL.revokeObjectURL(playbackUrl.current);
      playbackUrl.current = null; setQuranPlayback(null); setAudioError(''); setLastCatalogTrack(track);
      setPlaying({ id: `catalog:${track.slug}`, name: track.title, subtitle: track.primaryArtist?.name ?? 'IslamicLib', artworkUrl: track.artworkUrl, nativeUri: url, url, catalogId: track.id });
    } catch (error) { setAccountError(String(error)); }
    finally { setAccountBusy(false); }
  }
  async function saveCatalogFavorite(track: CatalogTrack) {
    if (!signedIn) { setAccountError('Sign in to save recordings to your account.'); return; }
    setAccountBusy(true); setAccountError('');
    try { await invoke('account_favorite', { trackId: track.id, favorite: true }); setDownloadStatus('Saved to account favorites.'); setFavoritesVersion((value) => value + 1); }
    catch { setAccountError('Could not save this favorite.'); }
    finally { setAccountBusy(false); }
  }
  async function downloadCatalog(track: CatalogTrack) {
    if (!signedIn) { setAccountError('Sign in to download this recording.'); return; }
    setAccountBusy(true); setAccountError(''); setDownloadStatus(`Downloading ${track.title}…`);
    try {
      const result = await invoke<{ id: string; path: string; filename: string; size: number }>('account_download', { slug: track.slug });
      const item: OfflineDownload = { ...result, title: track.title, artist: track.primaryArtist?.name ?? 'IslamicLib', artworkUrl: track.artworkUrl, addedAt: Date.now() };
      try { await saveDownload(item); } catch (error) { await invoke('remove_download', { id: result.id }).catch(() => undefined); throw error; }
      setDownloads((old) => [item, ...old]); setDownloadStatus('Saved to Downloads in your library.');
    } catch (error) { setDownloadStatus(''); setAccountError(String(error)); }
    finally { setAccountBusy(false); }
  }
  function playDownload(item: OfflineDownload) {
    if (playbackUrl.current) URL.revokeObjectURL(playbackUrl.current);
    playbackUrl.current = null; setQuranPlayback(null); setAudioError('');
    setPlaying({ id: `download:${item.id}`, name: item.title, subtitle: item.artist, url: convertFileSrc(item.path), nativeUri: `file://${item.path.split('/').map(encodeURIComponent).join('/')}`, artworkUrl: item.artworkUrl });
  }
  async function removeDownloaded(item: OfflineDownload) {
    if (!window.confirm(`Remove downloaded “${item.title}” from this device?`)) return;
    try {
      await invoke('remove_download', { id: item.id }); await removeDownloadRecord(item.id);
      setDownloads((old) => old.filter((download) => download.id !== item.id));
      if (playing?.id === `download:${item.id}`) { audio.current?.pause(); setPlaying(null); }
    } catch { setLibraryError('Could not remove the download.'); }
  }
  async function loadCatalog(term = '') {
    const generation = ++catalogGeneration.current;
    setCatalogLoading(true); setCatalogError('');
    try {
      const result = isTauri()
        ? await invoke<CatalogResult>('catalog_search', { query: term, page: 1 })
        : await fetch(`https://islamiclib.vercel.app/api/catalog/tracks?q=${encodeURIComponent(term)}&page=1&limit=30`).then((r) => { if (!r.ok) throw Error('Catalog unavailable'); return r.json() as Promise<CatalogResult>; });
      if (generation === catalogGeneration.current) setTracks(Array.isArray(result.items) ? result.items : []);
    } catch { if (generation === catalogGeneration.current) { setTracks([]); setCatalogError('Could not load the catalog. Check your connection and try again.'); } }
    finally { if (generation === catalogGeneration.current) setCatalogLoading(false); }
  }
  async function openChapter(id: number, language: QuranTranslationCode = translation, verse: number | null = null) {
    setTargetVerse(verse);
    const generation = ++chapterGeneration.current;
    setChapter(null); setChapterError(''); setChapterLoading(true);
    try { const value = await getSurah(id, language); if (generation === chapterGeneration.current) setChapter(value); }
    catch { if (generation === chapterGeneration.current) setChapterError('Unable to load this surah. Check your connection and try again.'); }
    finally { if (generation === chapterGeneration.current) setChapterLoading(false); }
  }
  useEffect(() => { if (page === 'discover') void loadCatalog(); }, [page]);
  useEffect(() => { if (chapter && targetVerse) { document.getElementById(`verse-${chapter.id}-${targetVerse}`)?.scrollIntoView({ block: 'center' }); setTargetVerse(null); } }, [chapter, targetVerse]);
  const place = prayerPlaces.find((p) => p.id === city) ?? prayerPlaces[0]!;
  useEffect(() => {
    if (page !== 'practice') return;
    const refresh = () => { if (document.visibilityState === 'visible') setPrayerDate(new Date()); };
    refresh();
    document.addEventListener('visibilitychange', refresh);
    return () => document.removeEventListener('visibilitychange', refresh);
  }, [page]);
  const prayerTimes = useMemo(() => computePrayerTimes({ ...place, method: prayerMethod === 'city' ? place.method : prayerMethod, madhab, date: prayerDate }), [place, prayerDate, prayerMethod, madhab]);
  const libraryGroups = useMemo(() => browseRecordings(local, libraryQuery, favoritesOnly, librarySort, libraryGroup), [local, libraryQuery, favoritesOnly, librarySort, libraryGroup]);
  const filteredSurahs = surahs.filter((s) => `${s.transliteration} ${s.translation} ${s.id}`.toLowerCase().includes(query.toLowerCase()));
  function go(next: Page) { setPage(next); setQuery(''); setChapter(null); setChapterError(''); setChapterLoading(false); chapterGeneration.current++; setMore(false); }
  async function importFiles(files: FileList | null) {
    if (!files?.length) return;
    const incoming = Array.from(files).filter((file) => file.type.startsWith('audio/') || /\.(mp3|m4a|aac|ogg|opus|wav|flac)$/i.test(file.name));
    if (!incoming.length) { setLibraryError('No supported audio files were selected.'); return; }
    setImporting(true); setLibraryError('');
    let saved = 0;
    try {
      for (const file of incoming) { const record = await saveRecording(file); setLocal((old) => [record, ...old]); saved++; }
    } catch { setLibraryError(`Saved ${saved} of ${incoming.length} recordings. Check available storage and try again.`); }
    finally { setImporting(false); }
  }
  function play(track: LocalRecording) {
    const next = URL.createObjectURL(track.blob);
    if (playbackUrl.current) URL.revokeObjectURL(playbackUrl.current);
    playbackUrl.current = next; setQuranPlayback(null); setAudioError(''); setPlaying({ id: track.id, name: recordingTitle(track), url: next, subtitle: track.artist || 'On this device', artworkFile: track.blob });
  }
  function playVerse(surah: Surah, verse: number, reader: QuranReciterId = reciter) {
    if (playbackUrl.current) URL.revokeObjectURL(playbackUrl.current);
    playbackUrl.current = null;
    setAudioError(''); setQuranPlayback({ surah, reciter: reader });
    setPlaying({ id: `quran:${surah.id}:${verse}`, name: `${surah.transliteration} ${surah.id}:${verse}`, subtitle: quranReciters.find((item) => item.id === reader)?.name ?? 'Qur’an recitation', url: recitationUrl(surah.id, verse, reader), nativeUri: recitationUrl(surah.id, verse, reader) });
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
    const next = queue.map((id) => local.find((track) => track.id === id)).find((track) => track !== undefined);
    if (!next) { setQueue([]); return false; }
    const index = queue.indexOf(next.id);
    setQueue((old) => old.slice(index + 1));
    play(next);
    return true;
  }
  function moveQueue(index: number, offset: number) {
    setQueue((old) => { const target = index + offset; if (target < 0 || target >= old.length) return old; const next = [...old]; [next[index], next[target]] = [next[target]!, next[index]!]; return next; });
  }
  async function createPlaylist() {
    const name = playlistName.trim();
    if (!name) return;
    const playlist: LocalPlaylist = { id: crypto.randomUUID(), name: name.slice(0, 80), trackIds: [], createdAt: Date.now() };
    try { await savePlaylist(playlist); setPlaylists((old) => [...old, playlist]); setSelectedPlaylist(playlist.id); setPlaylistName(''); setLibraryError(''); }
    catch { setLibraryError('Could not save the playlist.'); }
  }
  async function updatePlaylist(playlist: LocalPlaylist, ids: string[]) {
    const updated = { ...playlist, trackIds: ids };
    try { await savePlaylist(updated); setPlaylists((old) => old.map((item) => item.id === updated.id ? updated : item)); setLibraryError(''); }
    catch { setLibraryError('Could not update the playlist.'); }
  }
  async function removePlaylist(playlist: LocalPlaylist) {
    if (!window.confirm(`Delete playlist “${playlist.name}”? Recordings will remain in your library.`)) return;
    try { await deletePlaylist(playlist.id); setPlaylists((old) => old.filter((item) => item.id !== playlist.id)); setSelectedPlaylist(''); }
    catch { setLibraryError('Could not delete the playlist.'); }
  }
  function playPlaylist(playlist: LocalPlaylist) {
    const available = playlist.trackIds.filter((id) => local.some((track) => track.id === id));
    const first = local.find((track) => track.id === available[0]);
    if (first) { setQueue(available.slice(1, 1001)); play(first); }
  }
  async function toggleFavorite(track: LocalRecording) {
    try { const updated = await setRecordingFavorite(track, !track.favorite); setLocal((old) => old.map((item) => item.id === updated.id ? updated : item)); }
    catch { setLibraryError('Could not update favorites.'); }
  }
  async function removeTrack(track: LocalRecording) {
    if (!window.confirm(`Remove “${track.name}” from this app? The original file will not be deleted.`)) return;
    try { await removeRecording(track.id); setLocal((old) => old.filter((item) => item.id !== track.id)); setQueue((old) => old.filter((id) => id !== track.id)); setRecent((old) => old.filter((id) => id !== track.id)); setPlaylists((old) => old.map((item) => ({ ...item, trackIds: item.trackIds.filter((id) => id !== track.id) }))); if (playing?.id === track.id) { audio.current?.pause(); setPlaying(null); if (playbackUrl.current) URL.revokeObjectURL(playbackUrl.current); playbackUrl.current = null; } }
    catch { setLibraryError('Could not remove the recording.'); }
  }
  onNativeEvent.current = (event) => {
    if (engine.current !== 'native' || !event.id || event.id !== nativePlayingId.current) return;
    if (typeof event.playing === 'boolean') { setIsPlaying(event.playing); if (event.playing) { rememberPlayback(); startHistory(); startStats(); } else { historyTracker.current.pause(); statsTracker.current.pause(); } }
    if (event.state === 'error') { setIsPlaying(false); setAudioError(event.message || 'Audio could not be played.'); }
    if (event.state === 'ended') { historyTracker.current.finish(true); statsTracker.current.finish(true); setIsPlaying(false); if (!playQueued() && playing?.id.startsWith('quran:')) playNeighbor(1); }
  };
  useEffect(() => {
    historyTracker.current.finish(); statsTracker.current.finish();
    setPosition(0); setDuration(0); seekGeneration.current++; recordedPlaying.current = null;
    if (nativeReady === 'loading') return;
    const generation = ++playerGeneration.current;
    const native = nativeReady === 'ready' && Boolean(playing?.nativeUri);
    playerOperations.current = playerOperations.current.catch(() => {}).then(async () => {
      if (generation !== playerGeneration.current) return;
      if (engine.current === 'native') { await stopNative().catch(() => {}); engine.current = 'none'; }
      audio.current?.pause();
      if (generation !== playerGeneration.current || !playing) { setIsPlaying(false); return; }
      if (native && playing.nativeUri) {
        const id = `play-${generation}-${Date.now()}`;
        nativePlayingId.current = id; engine.current = 'native';
        try { await playNative({ uri: playing.nativeUri, title: playing.name, artist: playing.subtitle, playbackId: id }); }
        catch {
          await stopNative().catch(() => {});
          if (generation === playerGeneration.current && audio.current) {
            engine.current = 'web'; setAudioError('Background player unavailable; playing in app only.');
            audio.current.src = playing.url; audio.current.load();
            await audio.current.play().catch(() => { setIsPlaying(false); setAudioError('Audio could not be played.'); });
          }
        }
      } else if (audio.current) {
        engine.current = 'web'; audio.current.src = playing.url; audio.current.load();
        await audio.current.play().catch(() => { if (generation === playerGeneration.current) { setIsPlaying(false); setAudioError('Audio could not be played.'); } });
      }
    });
  }, [playing, nativeReady]);
  useEffect(() => {
    if (!playing || !playerExpanded) return;
    let active = true;
    const refresh = () => {
      if (document.visibilityState !== 'visible' || engine.current !== 'native') return;
      const generation = playerGeneration.current, seek = seekGeneration.current;
      void nativeStatus().then((status) => {
        if (!active || generation !== playerGeneration.current || seek !== seekGeneration.current) return;
        setPosition(Math.max(0, status.positionMs / 1000)); setDuration(Math.max(0, status.durationMs / 1000));
      }).catch(() => {});
    };
    refresh();
    const timer = window.setInterval(refresh, 1000);
    return () => { active = false; window.clearInterval(timer); };
  }, [playing, playerExpanded, isPlaying]);
  function seekTo(seconds: number) {
    if (!Number.isFinite(seconds) || duration <= 0) return;
    const value = Math.max(0, Math.min(seconds, duration));
    seekGeneration.current++; setPosition(value);
    if (engine.current === 'native') void seekNative(value * 1000).catch(() => setAudioError('Could not seek in this recording.'));
    else if (audio.current) audio.current.currentTime = value;
  }
  function startStats() { if (playing) statsTracker.current.start(playing.id, playing.name); }
  function startHistory() { if (signedIn && historyAccepting.current && playing?.catalogId) historyTracker.current.start(playing.catalogId); }
  function rememberPlayback() {
    if (!playing || !local.some((item) => item.id === playing.id) || recordedPlaying.current === playing.id) return;
    recordedPlaying.current = playing.id;
    setRecent((old) => addRecent(old, playing.id));
  }
  function togglePlayback() {
    if (engine.current === 'native') {
      void (isPlaying ? pauseNative() : resumeNative()).catch(() => setAudioError('Android player control failed.'));
    } else if (isPlaying) audio.current?.pause();
    else void audio.current?.play().catch(() => setAudioError('Audio could not be played.'));
  }
  function closePlayer() { audio.current?.pause(); setPlaying(null); }

  return <div className="app">
    <style>{fontStyle}</style><header className="topbar"><button className="brand" onClick={() => go('home')} aria-label="IslamicLib home">Islamic<span>Lib</span></button><button className="icon-button" onClick={() => setMore(!more)} aria-label="Settings" aria-expanded={more}>{more ? <X/> : <Settings2/>}</button></header>
    {more && <aside className="notice"><strong>Settings</strong><label className="field">Appearance<select value={theme} onChange={(event) => setTheme(event.target.value as ThemeId)}>{themes.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.mode}</option>)}</select></label><label className="field">Prayer location<select value={city} onChange={(event) => setCity(event.target.value)}>{prayerPlaces.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label><label className="field">Prayer calculation method<select value={prayerMethod} onChange={(event) => setPrayerMethod(event.target.value as PrayerMethodId | 'city')}><option value="city">City default</option>{prayerMethods.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select></label><label className="field">Asr calculation<select value={madhab} onChange={(event) => setMadhab(event.target.value as AsrMadhab)}><option value="hanafi">Hanafi (later Asr)</option><option value="shafi">Standard (Shafi'i / Maliki / Hanbali)</option></select></label><label className="field">Qur'an translation<select value={translation} onChange={(event) => { const next = event.target.value as QuranTranslationCode; setTranslation(next); if (chapter) void openChapter(chapter.id, next); }}>{quranTranslationLanguages.map((item) => <option key={item.code} value={item.code}>{item.label}</option>)}</select></label><label className="field">Qur'an reciter<select value={reciter} onChange={(event) => setReciter(event.target.value as QuranReciterId)}>{quranReciters.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>{preferencesError && <p role="alert">Settings could not be saved on this device.</p>}<button onClick={() => setMore(false)}>Close</button></aside>}
    {reminders.alert && <div className="reminder-alert" role="alert"><strong>{reminders.alert}</strong><button className="text-button" onClick={reminders.dismiss}>Dismiss</button></div>}
    <main key={page} className={`content${playing ? " has-player" : ""}`}>
      {page === 'home' && <>
        <PageTitle eyebrow="A ROOM OF YOUR OWN" title="Listening room" description="Your recordings, curated shelves, and recent listening in one calm space."/><section className="hero"><div className="hero-inner"><p className="eyebrow">YOUR MUSIC, YOUR SPACE</p><h1>A quieter place for <em>what moves you.</em></h1><p>Bring your own recordings. They stay on this device, ready whenever you are.</p><div className="hero-actions"><button className="primary" onClick={() => go('library')}>Your library <ArrowRight size={18}/></button><button className="hero-secondary" onClick={() => go('discover')}>Explore online catalog</button></div><p className="footnote">Private by design · Local files stay on this device</p></div><div className="hero-orbit" aria-hidden="true"/></section>
        <div className="section-head"><div><p className="eyebrow">QUICK ACCESS</p><h2>Get started</h2></div></div>
        <div className="destinations">{tabs.slice(1).map(({ id, label, Icon }) => <button key={id} onClick={() => go(id)}><span className="destination-icon"><Icon size={21}/></span><span><strong>{label}</strong><small>{id === 'discover' ? 'Browse recordings' : id === 'quran' ? 'Read and reflect' : id === 'practice' ? 'Prayer and remembrance' : 'Your recordings'}</small></span><ArrowRight size={18}/></button>)}</div>
        <div className="quote"><BookOpen size={19}/><p>“Indeed, with hardship comes ease.” <small>Qur’an 94:6</small></p></div>
      </>}
      {page === 'discover' && <><PageTitle eyebrow="DISCOVER" title="The catalog" description="Explore recordings from IslamicLib."/><form className="search" onSubmit={(e) => { e.preventDefault(); void loadCatalog(query); }}><Search size={19}/><input aria-label="Search catalog" value={query} maxLength={100} onChange={(e) => setQuery(e.target.value)} placeholder="Search recordings"/><button type="submit">Search</button></form><section className="account-panel"><h2>Account</h2>{signedIn ? <><p className="footnote">Signed in for this session.</p><button className="text-button" disabled={accountBusy} onClick={() => void signOut()}>Sign out</button></> : <form className="account-form" onSubmit={(event) => void signIn(event)}><label>Email<input type="email" autoComplete="username" required value={email} onChange={(event) => setEmail(event.target.value)}/></label><label>Password<input type="password" autoComplete="current-password" required value={password} onChange={(event) => setPassword(event.target.value)}/></label><button className="primary" type="submit" disabled={accountBusy}>Sign in</button></form>}{accountError && <p className="empty" role="alert">{accountError}</p>}{historySyncError && <p className="empty" role="alert">Some listening history could not be synchronized.</p>}{downloadStatus && <p className="empty" role="status">{downloadStatus}</p>}</section>{signedIn && <><AccountFavorites version={favoritesVersion} onPlay={(track) => void playCatalog(track)}/><AccountPlaylists addTrack={lastCatalogTrack} onPlay={(track) => void playCatalog(track)}/><AccountSettings onPlay={(track) => void playCatalog(track)}/><AccountPlayerState onPlay={(track) => void playCatalog(track)}/></>}{catalogDetail ? <CatalogDetail target={catalogDetail} onClose={() => setCatalogDetail(null)} onOpen={setCatalogDetail} onPlay={(track) => void playCatalog(track)} onDownload={(track) => void downloadCatalog(track)}/> : <Discovery onPlay={(track) => void playCatalog(track)} onDownload={(track) => void downloadCatalog(track)} onOpen={setCatalogDetail}/>}<div className="section-head"><h2>Recordings</h2><button className="text-button" onClick={() => void loadCatalog(query)}>Refresh</button></div>{catalogLoading && <p className="empty" role="status">Loading recordings…</p>}{catalogError && <p className="empty" role="alert">{catalogError}</p>}{!catalogLoading && !catalogError && tracks.length === 0 && <p className="empty">No recordings found.</p>}<div className="track-list">{tracks.map((track) => <article className="track" key={track.id || track.slug}><Artwork url={track.artworkUrl}/><button className="track-play" onClick={() => setCatalogDetail({ kind: 'track', slug: track.slug })}><span className="track-text"><strong>{track.title}</strong><small>{track.primaryArtist?.name || 'IslamicLib'}</small></span></button><button className="row-action" disabled={accountBusy} onClick={() => void saveCatalogFavorite(track)} aria-label={`Save ${track.title} to account favorites`}><Heart size={18}/></button>{track.downloadAllowed && <button className="row-action" disabled={accountBusy} onClick={() => void downloadCatalog(track)} aria-label={`Download ${track.title}`}><Download size={18}/></button>}<button className="row-action" disabled={accountBusy} onClick={() => void playCatalog(track)} aria-label={`Play ${track.title}`}><Play size={18}/></button></article>)}</div><p className="footnote">Sign-in lasts until the app closes. Streaming needs an internet connection.</p></>}
      {page === 'quran' && <><PageTitle eyebrow="READ & REFLECT" title="The Qur’an" description="Browse all 114 surahs."/>{(chapter || chapterLoading || chapterError) ? <><button className="back" onClick={() => { chapterGeneration.current++; setChapter(null); setChapterError(''); setChapterLoading(false); }}><ArrowLeft size={18}/> All surahs</button>{chapterLoading && <p className="empty" role="status">Loading surah…</p>}{chapterError && <p className="empty" role="alert">{chapterError}</p>}{chapter && <>{quranTools.storageError && <p className="empty" role="alert">Could not save your reading progress on this device.</p>}<label className="field">Translation<select value={translation} onChange={(e) => { const language = e.target.value as QuranTranslationCode; setTranslation(language); void openChapter(chapter.id, language); }}>{quranTranslationLanguages.map((item) => <option key={item.code} value={item.code}>{item.native}</option>)}</select></label><label className="field quran-setting">Reciter<select value={reciter} onChange={(e) => setReciter(e.target.value as QuranReciterId)}>{quranReciters.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label><div className="chapter-head"><p className="eyebrow">SURAH {chapter.id}</p><h2>{chapter.transliteration}</h2><p>{chapter.translation} · {chapter.totalVerses} verses</p></div>{chapter.verses.map((verse) => <article className="verse" id={`verse-${chapter.id}-${verse.id}`} key={verse.id}><span className="verse-number">{chapter.id}:{verse.id}</span><button className="text-button" aria-pressed={quranTools.state.bookmarks.some((item) => item.surah === chapter.id && item.verse === verse.id)} onClick={() => quranTools.toggleBookmark(chapter.id, verse.id)}>{quranTools.state.bookmarks.some((item) => item.surah === chapter.id && item.verse === verse.id) ? 'Saved' : 'Save'}</button><button className="verse-play" onClick={() => playVerse(chapter, verse.id)} aria-label={`Play verse ${chapter.id}:${verse.id}`}><Play size={18}/> Listen</button><p className="arabic" lang="ar" dir="rtl">{verse.text}</p><p>{verse.translation}</p><VerseTafsir surah={chapter.id} verse={verse.id} translation={translation}/></article>)}</>}</> : <><QuranLibraryTools state={quranTools.state} storageError={quranTools.storageError} onOpen={(surah, verse) => void openChapter(surah, translation, verse)} onStartPlan={quranTools.startPlan} onToggleDay={quranTools.toggleDay}/><label className="search"><Search size={19}/><input aria-label="Search surahs" placeholder="Search surahs" value={query} onChange={(e) => setQuery(e.target.value)}/></label><div className="surah-list">{filteredSurahs.map((s) => <button key={s.id} className="surah" onClick={() => void openChapter(s.id)}><span className="number">{s.id}</span><span><strong>{s.transliteration}</strong><small>{s.translation} · {s.totalVerses} verses</small></span><span className="surah-arabic" lang="ar">{s.name}</span></button>)}</div></>}</>}
      {page === 'practice' && <><PageTitle eyebrow="DAILY PRACTICE" title="A moment to pause" description="Prayer times and remembrance, at your pace."/><div className="section-head"><h2>Prayer times</h2><MoonStar size={20}/></div><label className="field">Location<select value={city} onChange={(e) => setCity(e.target.value)}>{prayerPlaces.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}</select></label><div className="prayers">{prayerNames.map((name) => <div key={name}><span>{prayerLabels[name].label}</span><strong>{new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', timeZone: place.timeZone }).format(prayerTimes[name])}</strong></div>)}</div><p className="footnote">Calculated for {place.label} using {prayerMethod === 'city' ? place.method : prayerMethod}; Asr: {madhab}. Verify with your local mosque.</p><WorshipTools place={place} date={prayerDate} reminders={reminders}/><div className="section-head"><h2>Remembrance</h2></div><div className="counter"><div><p className="eyebrow">DHIKR COUNTER</p><strong>{count}</strong></div><div className="counter-actions"><button onClick={() => setCount(0)}>Reset</button><button className="count" aria-label="Increase dhikr count" onClick={() => setCount((n) => n + 1)}><Plus/></button></div></div><button className="wide-action" onClick={() => setDuasOpen(!duasOpen)} aria-expanded={duasOpen}><BookOpen size={20}/><span>Qur’anic supplications<small>Browse the desktop collection</small></span><ArrowRight size={18}/></button>{duasOpen && <div>{duas.map((dua) => <article className="verse" key={dua.id}><strong>{dua.title}</strong><p className="arabic" lang="ar" dir="rtl">{dua.arabic}</p><p>{dua.meaning}</p><small>{dua.source}</small></article>)}</div>}</>}
      {page === 'library' && <><PageTitle eyebrow="YOUR COLLECTION" title="Your library" description="Your recordings, saved on this device."/><input ref={input} type="file" accept="audio/*" multiple hidden onChange={(e) => { const files = e.currentTarget.files; void importFiles(files); e.currentTarget.value = ''; }}/><button className="import" disabled={importing} onClick={() => input.current?.click()}><span className="destination-icon"><Plus/></span><span><strong>{importing ? 'Saving recordings…' : 'Add recordings'}</strong><small>Copy audio files into your library</small></span><ArrowRight size={18}/></button>{libraryError && <p className="empty" role="alert">{libraryError}</p>}<div className="section-head"><h2>{favoritesOnly ? 'Favorites' : 'Recordings'}</h2><button className="text-button" onClick={() => setFavoritesOnly(!favoritesOnly)} aria-pressed={favoritesOnly}>{favoritesOnly ? 'Show all' : 'Favorites'}</button></div><label className="search library-search"><Search size={18}/><input aria-label="Search your recordings" placeholder="Search title, reciter or album" value={libraryQuery} onChange={(event) => setLibraryQuery(event.target.value)}/></label><div className="library-filters"><label className="field">Sort<select value={librarySort} onChange={(event) => setLibrarySort(event.target.value as LibrarySort)}><option value="recent">Recently added</option><option value="title">Title</option><option value="artist">Reciter</option><option value="album">Album</option></select></label><label className="field">Group<select value={libraryGroup} onChange={(event) => setLibraryGroup(event.target.value as LibraryGroup)}><option value="none">All recordings</option><option value="artist">Reciter</option><option value="album">Album</option></select></label></div>{libraryGroups.every((group) => group.tracks.length === 0) ? <div className="empty-card"><Headphones size={28}/><strong>{libraryQuery ? 'No matching recordings' : favoritesOnly ? 'No favorites yet' : 'Your listening starts here'}</strong><p>{libraryQuery ? 'Try another search.' : favoritesOnly ? 'Save a recording to see it here.' : 'Choose recordings from your device to listen.'}</p></div> : <div className="track-list">{libraryGroups.map((group) => <section key={group.label || 'all'}>{group.label && <h3 className="library-group">{group.label}</h3>}{group.tracks.map((track) => <article className="track" key={track.id}><button className="track-play" onClick={() => play(track)}><Artwork file={track.blob}/><span className="track-text"><strong>{recordingTitle(track)}</strong><small>{track.artist || 'On this device'}{track.album ? ` · ${track.album}` : ''} · {(track.size / 1024 / 1024).toFixed(1)} MB</small></span><Play size={18}/></button>{selectedPlaylist && <button className="row-action" onClick={() => { const playlist = playlists.find((item) => item.id === selectedPlaylist); if (playlist && !playlist.trackIds.includes(track.id)) void updatePlaylist(playlist, [...playlist.trackIds, track.id]); }} aria-label={`Add ${track.name} to selected playlist`}><Plus size={18}/></button>}<button className="row-action" onClick={() => setQueue((old) => old.length < 1000 ? [...old, track.id] : old)} aria-label={`Add ${track.name} to queue`}><ListMusic size={18}/></button><button className="row-action" onClick={() => void toggleFavorite(track)} aria-label={track.favorite ? `Remove ${track.name} from favorites` : `Add ${track.name} to favorites`} aria-pressed={track.favorite}><Heart size={18} fill={track.favorite ? 'currentColor' : 'none'}/></button><button className="row-action" onClick={() => void removeTrack(track)} aria-label={`Remove ${track.name}`}><Trash2 size={18}/></button></article>)}</section>)}</div>}<section aria-label="Recently played"><button className="wide-action" onClick={() => setRecentOpen(!recentOpen)} aria-expanded={recentOpen}><span>Recently played<small>Local recordings played on this device</small></span><ArrowRight size={18}/></button>{recentOpen && <>{recent.map((id) => { const item = local.find((track) => track.id === id); return item ? <button className="discovery-row" key={id} onClick={() => play(item)}><strong>{recordingTitle(item)}</strong><small>{item.artist || 'On this device'}</small></button> : null; })}{!recent.some((id) => local.some((track) => track.id === id)) && <p className="footnote">No recently played local recordings.</p>}{recent.length > 0 && <button className="text-button" onClick={() => { if (window.confirm('Clear local listening history?')) setRecent([]); }}>Clear local history</button>}</>}</section><section aria-label="Listening statistics"><button className="wide-action" onClick={() => setStatsOpen(!statsOpen)} aria-expanded={statsOpen}><span>Listening insights<small>Playback observed by this app on this device</small></span><ArrowRight size={18}/></button>{statsOpen && <><div className="prayers"><div><span>Listening time</span><strong>{Math.floor(stats.reduce((sum, item) => sum + item.seconds, 0) / 60)} min</strong></div><div><span>Plays</span><strong>{stats.reduce((sum, item) => sum + item.plays, 0)}</strong></div></div>{[...stats].sort((a, b) => b.seconds - a.seconds).slice(0, 10).map((item) => <div className="discovery-row" key={item.id}><strong>{item.title}</strong><small>{Math.floor(item.seconds / 60)} min · {item.plays} plays</small></div>)}{stats.length > 0 && <button className="text-button" onClick={() => { if (window.confirm('Clear local listening insights?')) statsTracker.current.clear(); }}>Clear insights</button>}<p className="footnote">Counts cover playback while the app can observe player events. Background playback and offline listening may be incomplete.</p></>}</section>{listeningStorageError && <p className="empty" role="alert">Could not save listening data on this device.</p>}<section aria-label="Downloads"><div className="section-head"><h2>Downloads</h2></div>{downloads.length === 0 ? <p className="empty">Downloaded recordings appear here.</p> : <div className="track-list">{downloads.map((item) => <article className="track" key={item.id}><button className="track-play" onClick={() => playDownload(item)}><Artwork url={item.artworkUrl}/><span className="track-text"><strong>{item.title}</strong><small>{item.artist} · {(item.size / 1024 / 1024).toFixed(1)} MB</small></span><Play size={18}/></button><button className="row-action" onClick={() => void removeDownloaded(item)} aria-label={`Remove download ${item.title}`}><Trash2 size={18}/></button></article>)}</div>}</section><section aria-label="Local playlists"><div className="section-head"><h2>Playlists</h2></div><form className="search" onSubmit={(event) => { event.preventDefault(); void createPlaylist(); }}><input aria-label="New playlist name" placeholder="Playlist name" maxLength={80} value={playlistName} onChange={(event) => setPlaylistName(event.target.value)}/><button type="submit">Create</button></form>{playlists.length > 0 && <><label className="field quran-setting">Selected playlist<select value={selectedPlaylist} onChange={(event) => setSelectedPlaylist(event.target.value)}><option value="">Select a playlist</option>{playlists.map((playlist) => <option key={playlist.id} value={playlist.id}>{playlist.name} ({playlist.trackIds.length})</option>)}</select></label>{playlists.filter((playlist) => playlist.id === selectedPlaylist).map((playlist) => <div key={playlist.id}><p className="footnote">Use the plus button beside a recording to add it here.</p><button className="text-button" disabled={!playlist.trackIds.length} onClick={() => playPlaylist(playlist)}>Play playlist</button><button className="text-button" onClick={() => void removePlaylist(playlist)}>Delete playlist</button>{playlist.trackIds.map((id, index) => { const track = local.find((item) => item.id === id); if (!track) return null; return <div className="queue-row" key={id}><span>{track.name}</span><button aria-label={`Move ${track.name} up`} disabled={index === 0} onClick={() => { const ids = [...playlist.trackIds]; [ids[index - 1], ids[index]] = [ids[index]!, ids[index - 1]!]; void updatePlaylist(playlist, ids); }}><ChevronUp size={18}/></button><button aria-label={`Move ${track.name} down`} disabled={index === playlist.trackIds.length - 1} onClick={() => { const ids = [...playlist.trackIds]; [ids[index + 1], ids[index]] = [ids[index]!, ids[index + 1]!]; void updatePlaylist(playlist, ids); }}><ChevronDown size={18}/></button><button aria-label={`Remove ${track.name} from playlist`} onClick={() => void updatePlaylist(playlist, playlist.trackIds.filter((trackId) => trackId !== id))}><X size={18}/></button></div>; })}</div>)}</>}</section><button className="wide-action" onClick={() => setQueueOpen(!queueOpen)} aria-expanded={queueOpen}><ListMusic size={20}/><span>Up next<small>{queue.length} queued recordings</small></span><ArrowRight size={18}/></button>{queueOpen && <div className="queue-list">{queue.length === 0 ? <p className="empty">Add recordings using the queue button.</p> : queue.map((id, index) => { const track = local.find((item) => item.id === id); if (!track) return null; return <div className="queue-row" key={`${id}-${index}`}><span>{track.name}</span><button onClick={() => moveQueue(index, -1)} disabled={index === 0} aria-label={`Move ${track.name} up`}><ChevronUp size={18}/></button><button onClick={() => moveQueue(index, 1)} disabled={index === queue.length - 1} aria-label={`Move ${track.name} down`}><ChevronDown size={18}/></button><button onClick={() => setQueue((old) => old.filter((_, i) => i !== index))} aria-label={`Remove ${track.name} from queue`}><X size={18}/></button></div>; })}{queue.length > 0 && <button className="text-button" onClick={() => setQueue([])}>Clear queue</button>}</div>}<p className="footnote">Files are copied into app storage; removing one here does not delete the original. Tags are read when files are imported; older imports without tags appear as unknown. The local recording queue and recent history are stored on this device; playback advancement still requires the app.</p></>}
    </main>
    {playing && <div className="mini"><Artwork className="mini-icon" file={playing.artworkFile} url={playing.artworkUrl}/><div><button className="mini-details" onClick={() => setPlayerExpanded(!playerExpanded)} aria-expanded={playerExpanded}><strong>{playing.name}</strong><small>{audioError || playing.subtitle}</small></button></div><button className="icon-button" aria-label="Previous recording" onClick={() => playNeighbor(-1)}><SkipBack size={18}/></button><button className="icon-button" aria-label={isPlaying ? 'Pause' : 'Play'} onClick={togglePlayback}>{isPlaying ? <Pause/> : <Play/>}</button><button className="icon-button" aria-label="Next recording" onClick={() => { if (!playQueued()) playNeighbor(1); }}><SkipForward size={18}/></button><button className="icon-button" aria-label="Close player" onClick={closePlayer}><X size={18}/></button></div>}
    {playing && playerExpanded && <section className="player-expanded" aria-label="Playback position"><div><span>{clock(position)}</span><span>{duration ? clock(duration) : '—:—'}</span></div><input type="range" aria-label="Playback position" min={0} max={duration || 1} step={1} value={Math.min(position, duration || 1)} disabled={!duration} onChange={(event) => seekTo(Number(event.target.value))}/>{engine.current === 'native' && <><button className="text-button" onClick={() => void openEqualizerNative().catch(() => setAudioError('No compatible device equalizer is available.'))}>Device equalizer</button><SleepTimer/></>}</section>}
    <audio ref={audio} onTimeUpdate={(event) => { if (engine.current === 'web') setPosition(event.currentTarget.currentTime || 0); }} onDurationChange={(event) => { if (engine.current === 'web') setDuration(Number.isFinite(event.currentTarget.duration) ? event.currentTarget.duration : 0); }} onPlay={() => { if (engine.current === 'web') { setIsPlaying(true); rememberPlayback(); startHistory(); startStats(); } }} onPause={() => { if (engine.current === 'web') { setIsPlaying(false); historyTracker.current.pause(); statsTracker.current.pause(); } }} onEnded={() => { if (engine.current !== 'web') return; historyTracker.current.finish(true); statsTracker.current.finish(true); setIsPlaying(false); if (!playQueued() && playing?.id.startsWith('quran:')) playNeighbor(1); }} onError={() => { if (engine.current === 'web' && playing) { setIsPlaying(false); setAudioError('Audio could not be played.'); } }}/>
    <nav className="nav" aria-label="Main navigation">{tabs.map(({id, label, Icon}) => <button key={id} onClick={() => go(id)} aria-current={page === id ? 'page' : undefined}><span><Icon size={21}/></span><small>{label}</small></button>)}</nav>
  </div>;
}
function clock(seconds: number) { const whole = Math.max(0, Math.floor(seconds)); return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`; }
function PageTitle({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) { return <div className="page-title"><p className="eyebrow">{eyebrow}</p><h1>{title}</h1><p>{description}</p></div>; }

createRoot(document.getElementById('root')!).render(<React.StrictMode><App/></React.StrictMode>);
