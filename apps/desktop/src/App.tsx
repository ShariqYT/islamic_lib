import { createPortal } from "react-dom";
import { BackdropLease } from "./components/ui/shared-backdrop";
import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Bug,
  FolderDown,
  ArrowRight,
  BarChart3,
  BookOpen,
  Compass,
  CornerDownLeft,
  Disc3,
  Download,
  Globe,
  Headphones,
  Heart,
  Home,
  Info,
  ListMusic,
  ListOrdered,
  MoonStar,
  Pause,
  Play,
  Search,
  Settings,
  Palette,
  User,
  X,
} from "lucide-react";
import { invoke } from "@tauri-apps/api/core";
import { listen } from "@tauri-apps/api/event";
import { Stage } from "./components/Stage";
import { readPreviewArtwork } from "./lib/preview-artwork";
import { searchResultTitle } from "./lib/search-result-title";
import { searchShortcut } from "./lib/shortcuts";
import { createPageHistory } from "./lib/pageHistory";
import { StartupSplash } from "./components/StartupSplash";
import { NativeAudio } from "./components/NativeAudio";
const ExpandedStage = lazy(() => import("./components/NowPlayingDeck").then((m) => ({ default: m.ExpandedStage })));
const ZenMode = lazy(() => import("./components/ZenMode").then((m) => ({ default: m.ZenMode })));
const MiniPlayerPiP = lazy(() => import("./components/MiniPlayerPiP").then((m) => ({ default: m.MiniPlayerPiP })));
import { SelectionBar } from "./components/SelectionBar";
import { AppTour, openTour } from "./components/AppTour";
import { Input } from "./components/ui/input";
import { Pages } from "./pages/Pages";
import { tracks, formatTime } from "./data/tracks";
import { isNativeDesktop, nativeLibraryService } from "./services/adapters";
import { getCurrentWebview } from "@tauri-apps/api/webview";
import {
  apiTrackToTrack,
  absoluteUrl,
  configureApiBase,
  getPlayerState,
  listNotifications,
  loadAccountIdentity,
  listServerFavorites,
  nativeNotify,
  notify,
  searchCatalog,
} from "./services/api";
import {
  computePrayerTimes,
  isPrayerMethod,
  prayerLabels,
  prayerPlaces,
  reminderIsDue,
} from "./services/worship";
import { uiDirection } from "./lib/i18n";
import { usePlayer } from "./stores/player";
import { DEFAULT_DARK_THEME, DEFAULT_LIGHT_THEME, themeMode } from "./lib/themes";
import { installErrorLog } from "./lib/errorLog";
import { checkForAppUpdates } from "./services/updater";
import type { PageId, ThemeId } from "./types";

const routePages: PageId[] = [
  "home",
  "library",
  "albums",
  "reciters",
  "playlists",
  "favorites",
  "recent",
  "queue",
  "stats",
  "folders",
  "settings",
  "online",
  "quran",
  "worship",
  "downloads",
  "account",
];
const pageCommands: { id: PageId; title: string; icon: typeof Home }[] = [
  { id: "home", title: "Go to listening room", icon: Home },
  { id: "online", title: "Online catalog — stream from IslamicLib", icon: Globe },
  { id: "quran", title: "Qur'an — read & listen", icon: BookOpen },
  { id: "worship", title: "Worship — prayer times, Hisn, du'as", icon: MoonStar },
  { id: "downloads", title: "Downloads — offline listening", icon: Download },
  { id: "account", title: "Account — sign in & sync", icon: User },
  { id: "library", title: "Browse all nasheeds", icon: Disc3 },
  { id: "albums", title: "Browse albums", icon: Disc3 },
  { id: "reciters", title: "Browse reciters", icon: Headphones },
  { id: "playlists", title: "Open playlists", icon: ListMusic },
  { id: "favorites", title: "Open favorites", icon: Heart },
  { id: "queue", title: "Open play queue", icon: ListOrdered },
  { id: "stats", title: "View listening insights", icon: BarChart3 },
  { id: "settings", title: "Open settings", icon: Settings },
];
const themeCommands: { id: ThemeId; title: string }[] = [
  "watermelon",
  "midnight",
  "obsidian",
  "aurora",
  "dune",
  "paper",
  "rose",
  "ocean",
  "amethyst",
  "forest",
  "mist",
  "ivory",
  "rose-light",
  "indigo",
  "ember",
  "mint",
].map((id) => ({
  id: id as ThemeId,
  title: `${id[0]!.toUpperCase()}${id.slice(1)} theme`,
}));

const TOAST_DURATION_MS = 4500;

export function App() {
  const previewFileInput = useRef<HTMLInputElement>(null);
  const previewUrls = useRef<string[]>([]);
  const previewMounted = useRef(false);
  useEffect(() => {
    previewMounted.current = true;
    return () => { previewMounted.current = false; previewUrls.current.forEach((url) => URL.revokeObjectURL(url)); previewUrls.current = []; };
  }, []);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [paletteOrigin, setPaletteOrigin] = useState({ x: 0, y: -12, scaleX: 0.97, scaleY: 0.97, sourceHeight: 36 });
  const palettePreviousFocus = useRef<HTMLElement | null>(null);
  const [playerOverlays, setPlayerOverlays] = useState({ expanded: false, zen: false, mini: false });
  const [toast, setToastState] = useState("");
  const [toastRevision, setToastRevision] = useState(0);
  const toastTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(toastTimer.current), []);
  const setToast = (message: string) => {
    window.clearTimeout(toastTimer.current);
    setToastState(message);
    if (message) {
      setToastRevision((revision) => revision + 1);
      toastTimer.current = window.setTimeout(() => setToastState(""), TOAST_DURATION_MS);
    }
  };
  const page = usePlayer((s) => s.page);
  const expanded = usePlayer((s) => s.expanded);
  const zenMode = usePlayer((s) => s.zenMode);
  const miniPlayer = usePlayer((s) => s.miniPlayer);
  const libraryTracks = usePlayer((s) => s.tracks);
  const accent = usePlayer((s) => s.accent);
  const theme = usePlayer((s) => s.theme);
  const surfaceMaterial = usePlayer((s) => s.surfaceMaterial);
  const appearanceMode = usePlayer((s) => s.appearanceMode);
  const powerMode = usePlayer((s) => s.powerMode);
  const reducedMotion = useReducedMotion();
  const quietMotion = powerMode === "power-saver" || reducedMotion === true;
  const setTheme = usePlayer((s) => s.setTheme);
  const tick = usePlayer((s) => s.tick);
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    setPlayerOverlays((mounted) => ({
      expanded: mounted.expanded || expanded,
      zen: mounted.zen || zenMode,
      mini: mounted.mini || miniPlayer,
    }));
  }, [expanded, zenMode, miniPlayer]);

  useEffect(() => {
    installErrorLog();
    const updateTimer = window.setTimeout(() => {
      void checkForAppUpdates().then((res) => {
        if (res.hasUpdate) {
          notify(`New update ${res.tagName} is available — open Settings, then About to download.`);
        }
      }).catch(() => {});
    }, 3500);
    if (isNativeDesktop) return () => window.clearTimeout(updateTimer);
    const timer = window.setInterval(() => {
      const state = usePlayer.getState();
      const current = state.tracks.find((track) => track.id === state.currentId);
      if (!current?.path?.startsWith("blob:")) tick();
    }, 1000);
    return () => {
      window.clearTimeout(updateTimer);
      window.clearInterval(timer);
    };
  }, [tick]);

  // Hardware mouse navigation must stay inside the SPA instead of letting
  // WebView2 navigate away while an overlay/backdrop is mounted.
  useEffect(() => {
    const history = createPageHistory(usePlayer.getState().page);
    let moving = false;
    const unsubscribe = usePlayer.subscribe((state, previous) => {
      if (!moving && state.page !== previous.page) history.record(state.page);
    });
    const onMouse = (event: MouseEvent) => {
      if (event.button !== 3 && event.button !== 4) return;
      event.preventDefault();
      event.stopPropagation();
      if (event.type !== "mousedown") return;
      const destination = history.move(event.button === 3 ? -1 : 1);
      if (!destination) return;
      setPaletteOpen(false);
      moving = true;
      usePlayer.getState().setPage(destination);
      moving = false;
    };
    window.addEventListener("mousedown", onMouse, true);
    window.addEventListener("mouseup", onMouse, true);
    window.addEventListener("auxclick", onMouse, true);
    return () => {
      unsubscribe();
      window.removeEventListener("mousedown", onMouse, true);
      window.removeEventListener("mouseup", onMouse, true);
      window.removeEventListener("auxclick", onMouse, true);
    };
  }, []);

  // URL -> Store sync (only when URL pathname itself changes)
  useEffect(() => {
    const id = location.pathname.split("/").filter(Boolean)[0] as
      | PageId
      | undefined;
    const current = usePlayer.getState().page;
    if (id && routePages.includes(id) && id !== current) {
      usePlayer.getState().setPage(id);
    }
  }, [location.pathname]);

  // Store -> URL sync (ensures setPage() from any button updates URL and scrolls to top)
  useEffect(() => {
    const id = location.pathname.split("/").filter(Boolean)[0] as
      | PageId
      | undefined;
    if (id !== page) {
      navigate(`/${page}`, { replace: true });
    }
    const scroller = document.querySelector<HTMLElement>(".canvas-scroll");
    if (scroller) scroller.scrollTop = 0;
  }, [page, location.pathname, navigate]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.material = surfaceMaterial;
    document.documentElement.dataset.power = powerMode;
    document.documentElement.dataset.native = String(isNativeDesktop);
    document.documentElement.style.setProperty("--accent", accent);
  }, [theme, accent, surfaceMaterial, powerMode]);

  useEffect(() => {
    const root = document.documentElement;
    const preference = window.matchMedia("(prefers-color-scheme: dark)");
    const applyMode = () => {
      const effective =
        appearanceMode === "system"
          ? preference.matches
            ? "dark"
            : "light"
          : appearanceMode;
      root.dataset.mode = effective;
      const current = usePlayer.getState().theme;
      if (themeMode(current) !== effective)
        usePlayer.getState().setTheme(effective === "light" ? DEFAULT_LIGHT_THEME : DEFAULT_DARK_THEME);
      if (isNativeDesktop) {
        void invoke("reapply_window_effects", {
          mode: effective,
          powerMode,
          surfaceMaterial,
        }).catch(() => {});
      }
    };
    applyMode();
    if (appearanceMode === "system")
      preference.addEventListener("change", applyMode);
    return () => preference.removeEventListener("change", applyMode);
  }, [appearanceMode, theme, powerMode, surfaceMaterial]);
  useEffect(() => {
    const listener = (event: Event) => {
      setToast((event as CustomEvent<string>).detail);
    };
    window.addEventListener("nasheed-toast", listener);
    return () => window.removeEventListener("nasheed-toast", listener);
  }, []);
  // Restore the saved website address + UI direction/language.
  const apiBaseUrl = usePlayer((s) => s.apiBaseUrl);
  const uiLanguage = usePlayer((s) => s.uiLanguage);
  const signedInEmail = usePlayer((s) => s.signedInEmail);
  useEffect(() => {
    configureApiBase(apiBaseUrl);
  }, [apiBaseUrl]);
  useEffect(() => {
    document.documentElement.dir = uiDirection(uiLanguage);
    document.documentElement.lang = uiLanguage === "ur" ? "ur" : uiLanguage === "ar" ? "ar" : "en";
  }, [uiLanguage]);

  // Prayer-time alerts (while the app is open).
  const prayerAlerts = usePlayer((s) => s.prayerAlerts);
  const prayerAlertsFired = useRef<Set<string>>(new Set());
  useEffect(() => {
    if (!usePlayer.getState().prayerAlerts) return;
    const check = () => {
      const state = usePlayer.getState();
      if (!state.prayerAlerts) return;
      const place =
        state.prayerCustom != null
          ? { latitude: state.prayerCustom.latitude, longitude: state.prayerCustom.longitude, method: "MuslimWorldLeague" as const, madhab: "hanafi" as const, timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone }
          : (() => {
              const preset = prayerPlaces.find((x) => x.id === state.prayerPlaceId) ?? prayerPlaces[0]!;
              return { latitude: preset.latitude, longitude: preset.longitude, method: preset.method, madhab: preset.madhab, timeZone: preset.timeZone };
            })();
      const method = isPrayerMethod(state.prayerMethod) ? state.prayerMethod : place.method;
      const madhab = state.prayerMadhab === "shafi" ? "shafi" : "hanafi";
      const now = new Date();
      const schedule = computePrayerTimes({ latitude: place.latitude, longitude: place.longitude, method, madhab: madhab as "hanafi" | "shafi", date: now, timeZone: place.timeZone });
      for (const name of ["fajr", "dhuhr", "asr", "maghrib", "isha"] as const) {
        const at = schedule[name];
        const key = `${place.latitude},${place.longitude}-${at.getTime()}-${name}`;
        if (now.getTime() >= at.getTime() && now.getTime() < at.getTime() + 60_000 && !prayerAlertsFired.current.has(key)) {
          prayerAlertsFired.current.add(key);
          void nativeNotify("IslamicLib — prayer time", `It is time for ${prayerLabels[name].label}.`);
        }
      }
    };
    check();
    const timer = window.setInterval(check, 20000);
    return () => window.clearInterval(timer);
  }, [prayerAlerts]);

  // Device reminder alerts (while the app is open).
  const remindersFired = useRef<Set<string>>(new Set());
  useEffect(() => {
    const check = () => {
      const now = new Date();
      for (const reminder of usePlayer.getState().localReminders) {
        if (!reminderIsDue(reminder, now)) continue;
        const key = `${reminder.id}-${now.toDateString()}-${reminder.time}`;
        if (remindersFired.current.has(key)) continue;
        remindersFired.current.add(key);
        void nativeNotify(reminder.title, reminder.note || reminder.kind);
      }
    };
    check();
    const timer = window.setInterval(check, 20000);
    return () => window.clearInterval(timer);
  }, []);

  // Profile images are private and must be fetched using the native session.
  useEffect(() => {
    if (!signedInEmail) return;
    let cancelled = false;
    let image: string | null = null;
    usePlayer.getState().setAccountAvatar(null);
    void loadAccountIdentity().then((profile) => {
      if (cancelled || usePlayer.getState().signedInEmail?.toLowerCase() !== profile.email.toLowerCase()) {
        if (profile.image?.startsWith("blob:")) URL.revokeObjectURL(profile.image);
        return;
      }
      image = profile.image;
      usePlayer.getState().setAccountName(profile.name);
      usePlayer.getState().setAccountAvatar(image);
    }).catch(() => { /* Keep the initials fallback when offline. */ });
    return () => {
      cancelled = true;
      if (image?.startsWith("blob:")) URL.revokeObjectURL(image);
      usePlayer.getState().setAccountAvatar(null);
    };
  }, [signedInEmail]);

  // Sync server favorites + restore the saved queue into the library, and
  // poll account notifications, whenever the user is signed in.
  useEffect(() => {
    if (!signedInEmail || !isNativeDesktop) return;
    let cancelled = false;
    (async () => {
      try {
        const favs = await listServerFavorites(1, 50);
        if (cancelled) return;
        const tracks = favs.items.map((item) => apiTrackToTrack(item.track));
        const state = usePlayer.getState();
        state.addOnlineTracks(tracks);
        const favIds = tracks.map((t) => t.id);
        usePlayer.setState((s) => ({
          favorites: [...new Set([...s.favorites, ...favIds])],
        }));
      } catch {
        /* offline or expired session: local library keeps working */
      }
      try {
        const { state: saved } = await getPlayerState();
        if (!cancelled && saved?.queue?.length) {
          const onlineTracks = saved.queue.map(apiTrackToTrack);
          usePlayer.getState().addOnlineTracks(onlineTracks);
          const s = usePlayer.getState();
          if (!s.currentId && onlineTracks.length > 0) {
            const idx = Math.min(Math.max(0, saved.currentIndex ?? 0), onlineTracks.length - 1);
            const target = onlineTracks[idx] ?? onlineTracks[0]!;
            const pos = Math.max(0, Math.floor(saved.positionSeconds ?? 0));
            usePlayer.setState({
              currentId: target.id,
              queue: onlineTracks.map((t) => t.id),
              elapsed: pos,
              elapsedFloat: pos,
              playing: false,
            });
          }
        }
      } catch {
        /* best-effort restore */
      }
    })();
    const poll = async () => {
      try {
        const result = await listNotifications(1, 1);
        const previous = usePlayer.getState().unreadNotifications;
        usePlayer.getState().setUnreadNotifications(result.unread);
        if (result.unread > previous) {
          notify(`You have ${result.unread} unread notification${result.unread === 1 ? "" : "s"}.`);
        }
      } catch {
        /* best-effort */
      }
    };
    void poll();
    const timer = window.setInterval(poll, 5 * 60_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [signedInEmail]);

  useEffect(() => {
    if (!isNativeDesktop) return;
    // Capture refresh before web content or browser defaults can consume it.
    const preventReload = (event: KeyboardEvent) => {
      if (event.key === "F5" || ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "r")) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    window.addEventListener("keydown", preventReload, true);
    return () => window.removeEventListener("keydown", preventReload, true);
  }, []);

  useEffect(() => {
    const suppressBrowserMenu = (event: MouseEvent) => event.preventDefault();
    window.addEventListener("contextmenu", suppressBrowserMenu);
    return () => window.removeEventListener("contextmenu", suppressBrowserMenu);
  }, []);

  const [dropActive, setDropActive] = useState(false);

  const AUDIO_RE = useMemo(
    () => /\.(mp3|wav|ogg|oga|opus|flac|m4a|aac|wma)$/i,
    [],
  );

  const handleDropped = useCallback(
    async (paths: string[]) => {
      if (!isNativeDesktop || paths.length === 0) return;
      const state = usePlayer.getState();
      state.setLibraryLoading(true);
      state.setLibraryError(null);
      try {
        const audioFiles: string[] = [];
        const folderCandidates: string[] = [];
        for (const path of paths) {
          if (AUDIO_RE.test(path)) audioFiles.push(path);
          else folderCandidates.push(path);
        }
        // Folder candidates are scanned as directories; non-directories
        // (e.g. dropped .txt/.pdf) fail the scan and are ignored.
        const folderResults = await Promise.all(
          folderCandidates.map((folder) =>
            nativeLibraryService.scanFolder(folder).catch(() => null),
          ),
        );
        const addedFolders = folderCandidates.filter((_, i) => folderResults[i] !== null);
        const folderTracks = folderResults.flat().filter((t): t is NonNullable<typeof t> => t !== null);
        const fileTracks = audioFiles.length
          ? await nativeLibraryService.scanFiles(audioFiles)
          : [];
        const merged = new Map(state.tracks.map((track) => [track.id, track]));
        const readdedPaths = new Set<string>();
        for (const track of folderTracks) {
          merged.set(track.id, track);
          readdedPaths.add((track.path ?? track.id).replace(/\\/g, "/").toLowerCase());
        }
        for (const track of fileTracks) {
          merged.set(track.id, track);
          readdedPaths.add((track.path ?? track.id).replace(/\\/g, "/").toLowerCase());
        }
        if (readdedPaths.size > 0 && state.excludedPaths.length > 0) {
          usePlayer.setState({
            excludedPaths: state.excludedPaths.filter(
              (p) => !readdedPaths.has(p.replace(/\\/g, "/").toLowerCase()),
            ),
          });
        }
        if (addedFolders.length) {
          state.setFolders([...new Set([...state.folders, ...addedFolders])]);
        }
        if (fileTracks.length) {
          state.addAddedFiles(fileTracks.map((track) => track.path!).filter(Boolean));
        }
        state.setTracks([...merged.values()]);
        const pieces = [
          addedFolders.length ? `${addedFolders.length} folder${addedFolders.length === 1 ? "" : "s"}` : null,
          fileTracks.length ? `${fileTracks.length} file${fileTracks.length === 1 ? "" : "s"}` : null,
        ].filter(Boolean);
        const total = folderTracks.length + fileTracks.length;
        setToast(
          pieces.length === 0
            ? "Nothing audio found in the drop."
            : `Added ${total} recording${total === 1 ? "" : "s"} from ${pieces.join(" and ")}.`,
        );
      } catch (error) {
        state.setLibraryError(
          error instanceof Error ? error.message : String(error),
        );
      } finally {
        usePlayer.getState().setLibraryLoading(false);
      }
    },
    [AUDIO_RE],
  );

  useEffect(() => {
    if (!isNativeDesktop) return;
    let unlisten: (() => void) | undefined;
    void getCurrentWebview()
      .onDragDropEvent((event) => {
        const payload = event.payload;
        if (payload.type === "enter" || payload.type === "over") {
          setDropActive(true);
        } else if (payload.type === "leave") {
          setDropActive(false);
        } else if (payload.type === "drop") {
          setDropActive(false);
          void handleDropped(payload.paths);
        }
      })
      .then((stop) => {
        unlisten = stop;
      })
      .catch(() => undefined);
    return () => unlisten?.();
  }, [handleDropped]);

  const importFolder = useCallback(async (path?: string) => {
    if (!isNativeDesktop) { previewFileInput.current?.click(); return; }
    const setLoading = usePlayer.getState().setLibraryLoading;
    setLoading(true);
    usePlayer.getState().setLibraryError(null);
    try {
      const folder = path ?? (await nativeLibraryService.pickFolder());
      if (!folder) {
        setLoading(false);
        return;
      }
      const found = await nativeLibraryService.scanFolder(folder);
      const state = usePlayer.getState();
      const merged = new Map(state.tracks.map((track) => [track.id, track]));
      const readdedPaths = new Set<string>();
      found.forEach((track) => {
        merged.set(track.id, track);
        readdedPaths.add((track.path ?? track.id).replace(/\\/g, "/").toLowerCase());
      });
      if (readdedPaths.size > 0 && state.excludedPaths.length > 0) {
        usePlayer.setState({
          excludedPaths: state.excludedPaths.filter(
            (p) => !readdedPaths.has(p.replace(/\\/g, "/").toLowerCase()),
          ),
        });
      }
      state.setFolders([...new Set([...state.folders, folder])]);
      state.setTracks([...merged.values()]);
      setToast(
        `Indexed ${found.length} local recording${found.length === 1 ? "" : "s"}.`,
      );
    } catch (error) {
      usePlayer
        .getState()
        .setLibraryError(
          error instanceof Error ? error.message : String(error),
        );
    }
  }, []);
  const rescan = useCallback(async () => {
    if (!isNativeDesktop) return;
    const state = usePlayer.getState();
    state.setLibraryLoading(true);
    state.setLibraryError(null);
    try {
      const roots = state.folders.length
        ? state.folders
        : [await nativeLibraryService.defaultMusicFolder()].filter(
            (path): path is string => !!path,
          );
      const loose = state.addedFiles.length
        ? await nativeLibraryService.scanFiles(state.addedFiles)
        : [];
      // Drop entries for files that went missing so the library heals itself.
      const surviving = new Set(loose.map((t) => t.path));
      if (surviving.size !== state.addedFiles.length) {
        state.setAddedFiles(state.addedFiles.filter((p) => surviving.has(p)));
      }
      const lists = await Promise.all(
        roots.map((path) => nativeLibraryService.scanFolder(path)),
      );
      const excluded = new Set(
        usePlayer
          .getState()
          .excludedPaths.map((p) => p.replace(/\\/g, "/").toLowerCase()),
      );
      const unique = new Map(
        [...lists.flat(), ...loose]
          .filter((track) => {
            const p = (track.path ?? track.id).replace(/\\/g, "/").toLowerCase();
            return !excluded.has(p);
          })
          .map((track) => [track.id, track]),
      );
      state.setFolders(roots);
      state.setTracks([...unique.values()]);
    } catch (error) {
      state.setLibraryError(
        error instanceof Error ? error.message : String(error),
      );
    }
  }, []);
  useEffect(() => {
    if (!isNativeDesktop) return;
    let cancelled = false;
    let ready = false;
    let draining = false;
    let unlisten: (() => void) | undefined;
    const drain = async () => {
      if (!ready || draining || cancelled) return;
      draining = true;
      try {
        while (!cancelled) {
          const paths = await invoke<string[]>("take_open_files");
          if (!paths.length) break;
          const found = await nativeLibraryService.scanFiles(paths);
          if (cancelled) break;
          if (!found.length) { setToast("The selected audio file could not be opened."); continue; }
          const current = usePlayer.getState();
          const tracks = new Map(current.tracks.map(track => [track.id, track]));
          found.forEach(track => tracks.set(track.id, track));
          current.addAddedFiles(found.map(track => track.path).filter((path): path is string => !!path));
          const openedPaths = new Set(found.map(track => (track.path ?? track.id).replace(/\\/g, "/").toLowerCase()));
          usePlayer.setState({ excludedPaths: current.excludedPaths.filter(path => !openedPaths.has(path.replace(/\\/g, "/").toLowerCase())) });
          current.setTracks([...tracks.values()]);
          usePlayer.getState().play(found[0].id);
        }
      } catch {
        if (!cancelled) setToast("Could not open the selected recording.");
      } finally { draining = false; }
    };
    void (async () => {
      try {
        const stop = await listen("open-files-available", () => void drain());
        if (cancelled) { stop(); return; }
        unlisten = stop;
        await rescan();
        if (cancelled) return;
        ready = true;
        await drain();
      } catch { if (!cancelled) setToast("Could not initialize file opening."); }
    })();
    return () => { cancelled = true; unlisten?.(); };
  }, [rescan]);
  const openPalette = useCallback(() => {
    if (paletteOpen) return;
    palettePreviousFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const source = document.querySelector<HTMLElement>(".sidebar-search")?.getBoundingClientRect();
    if (source && source.width && source.height) {
      const width = Math.min(560, window.innerWidth * 0.92);
      setPaletteOrigin({ x: source.left - (window.innerWidth - width) / 2, y: source.top - window.innerHeight * 0.14, scaleX: source.width / width, scaleY: 0.16, sourceHeight: source.height });
    }
    setPaletteOpen(true);
  }, [paletteOpen]);
  const closePalette = useCallback(() => {
    setPaletteOpen(false);
    palettePreviousFocus.current?.focus();
  }, []);

  useEffect(() => {
    const onTourSurface = (event: Event) => {
      if ((event as CustomEvent<string>).detail === "search") openPalette();
      else setPaletteOpen(false);
    };
    window.addEventListener("nasheed-tour-surface", onTourSurface);
    return () => window.removeEventListener("nasheed-tour-surface", onTourSurface);
  }, [openPalette]);

  return (
    <>
      <StartupSplash />
      {!isNativeDesktop && <input ref={previewFileInput} type="file" accept="audio/*,.mp3,.m4a,.aac,.wav,.ogg,.opus,.flac,.lrc" multiple hidden onChange={(event) => {
        const files = Array.from(event.currentTarget.files ?? []);
        event.currentTarget.value = "";
        if (!files.length) return;
        const state = usePlayer.getState();
        state.setLibraryLoading(true);
        const sidecars = new Map(files.filter((file) => /\.lrc$/i.test(file.name) && file.size <= 1_000_000).map((file) => [file.name.replace(/\.lrc$/i, "").toLowerCase(), file]));
        const audioFiles = files.filter((file) => file.type.startsWith("audio/") || /\.(?:mp3|m4a|aac|wav|ogg|opus|flac)$/i.test(file.name));
        void Promise.all(audioFiles.map(async (file): Promise<import("./types").Track | null> => {
          const path = URL.createObjectURL(file);
          previewUrls.current.push(path);
          const duration = await new Promise<number>((resolve) => {
            const audio = new Audio();
            let finished = false;
            const finish = (value: number) => { if (finished) return; finished = true; window.clearTimeout(timeout); audio.removeAttribute("src"); audio.load(); resolve(value); };
            const timeout = window.setTimeout(() => finish(0), 8000);
            audio.preload = "metadata";
            audio.onloadedmetadata = () => finish(Number.isFinite(audio.duration) ? audio.duration : 0);
            audio.onerror = () => finish(0);
            audio.src = path;
          });
          if (duration <= 0) { URL.revokeObjectURL(path); previewUrls.current = previewUrls.current.filter((url) => url !== path); return null; }
          const title = file.name.replace(/\.[^.]+$/, "") || file.name;
          const [lyrics, artwork] = await Promise.all([
            sidecars.get(title.toLowerCase())?.text().catch(() => "") ?? Promise.resolve(""),
            readPreviewArtwork(file),
          ]);
          if (!previewMounted.current) return null;
          const artworkUrl = artwork ? URL.createObjectURL(artwork) : null;
          if (artworkUrl) previewUrls.current.push(artworkUrl);
          return { id: `browser-file:${crypto.randomUUID()}`, title, reciter: "On this device", album: "Local files", duration: Math.max(1, Math.round(duration)), palette: "sand", mark: title.slice(0, 1), path, lyrics, artworkUrl, source: "local" };
        })).then((items) => {
          if (!previewMounted.current) return;
          const added = items.filter((item): item is import("./types").Track => item !== null);
          usePlayer.getState().setTracks([...usePlayer.getState().tracks, ...added]);
          notify(added.length ? `Added ${added.length} recording${added.length === 1 ? "" : "s"} for this preview session.` : "No playable audio files were selected.");
        }).catch(() => { usePlayer.getState().setLibraryLoading(false); notify("Could not add those audio files."); });
      }}/>}
      <AppTour />
      <NativeAudio />
      {dropActive && (
        <div className="drop-overlay" aria-hidden="true">
          <div className="drop-card">
            <FolderDown size={30} strokeWidth={1.6} />
            <b>Drop to add to your library</b>
            <span>Folders get scanned · audio files (mp3, flac, m4a, wav, ogg…) are added directly</span>
          </div>
        </div>
      )}
      <Stage onSearch={openPalette}>
        <AnimatePresence mode="wait">
          <motion.div
            key={page}
            className="page"
            initial={quietMotion ? false : { opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={
              quietMotion
                ? { opacity: 0, transition: { duration: 0 } }
                : { opacity: 0, y: -5, transition: { duration: 0.2, ease: [0.32, 0.72, 0, 1] } }
            }
            transition={
              quietMotion
                ? { duration: 0 }
                : { duration: 0.42, ease: [0.32, 0.72, 0, 1] }
            }
          >
            <Pages onImportFolder={() => void importFolder()} />
          </motion.div>
        </AnimatePresence>
      </Stage>
      <Suspense fallback={null}>
        {playerOverlays.expanded && <ExpandedStage />}
        {playerOverlays.zen && <ZenMode />}
        {playerOverlays.mini && <MiniPlayerPiP />}
      </Suspense>
      <SelectionBar />
      <CommandPalette
        open={paletteOpen}
        close={closePalette}
        origin={paletteOrigin}
        allTracks={libraryTracks}
        quietMotion={quietMotion}
        onNavigate={(id) => {
          usePlayer.getState().setPage(id);
          navigate(`/${id}`);
        }}
        onTheme={(id) => setTheme(id)}
      />
      {createPortal(<div className="toast-positioner">
        <AnimatePresence>
          {toast && (
            <motion.div
              className="toast"
              initial={quietMotion ? false : { opacity: 0, y: -20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={quietMotion ? { opacity: 0, transition: { duration: 0 } } : { opacity: 0, y: -12 }}
              transition={quietMotion ? { duration: 0 } : { duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
            >
              <span className="toast-icon" aria-hidden="true"><Info size={16} /></span>
              <span className="toast-message" role="status">{toast}</span>
              <button className="toast-dismiss" type="button" aria-label="Dismiss notification" onClick={() => setToast("")}><X size={15} /></button>
              <span className="toast-progress" aria-hidden="true"><span key={toastRevision} className="toast-progress-fill" style={{ animationDuration: `${TOAST_DURATION_MS}ms` }}/></span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>, document.body)}
    </>
  );
}

function CommandPalette({
  open,
  close,
  onNavigate,
  onTheme,
  allTracks,
  quietMotion,
  origin,
}: {
  open: boolean;
  close: () => void;
  onNavigate: (id: PageId) => void;
  onTheme: (id: ThemeId) => void;
  allTracks: typeof tracks;
  quietMotion: boolean;
  origin: { x: number; y: number; scaleX: number; scaleY: number; sourceHeight: number };
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [panelHeight, setPanelHeight] = useState(0);
  const resultsRef = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);
  const current = usePlayer((s) => s.currentId);
  const playing = usePlayer((s) => s.playing);
  const currentTrack = allTracks.find((track) => track.id === current);
  const play = usePlayer((s) => s.play);
  const toggle = usePlayer((s) => s.toggle);
  const toggleFavorite = usePlayer((s) => s.toggleFavorite);
  const favs = usePlayer((s) => s.favorites);
  const [onlineResults, setOnlineResults] = useState<{ slug: string; title: string; artist: string; artworkUrl: string | null }[]>([]);
  useEffect(() => {
    const panel = panelRef.current;
    if (!open || !panel) return;
    const measure = () => setPanelHeight(panel.offsetHeight);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(panel);
    return () => observer.disconnect();
  }, [open]);
  const originTransform = { x: origin.x, y: origin.y, scaleX: origin.scaleX, scaleY: panelHeight ? origin.sourceHeight / panelHeight : origin.scaleY };
  useEffect(() => {
    if (!open || !isNativeDesktop || query.trim().length < 2) {
      setOnlineResults([]);
      return;
    }
    let cancelled = false;
    const timer = window.setTimeout(() => {
      void searchCatalog({ q: query.trim(), limit: 6 })
        .then((result) => {
          if (!cancelled) {
            setOnlineResults(result.items.map((t) => ({ slug: t.slug, title: t.title, artist: t.primaryArtist?.name ?? "", artworkUrl: absoluteUrl(t.artworkUrl) })));
          }
        })
        .catch(() => { if (!cancelled) setOnlineResults([]); });
    }, 300);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [open, query]);

  const commands = useMemo(() => {
    const q = query.toLowerCase().trim();
    const pages = pageCommands
      .filter(
        (x) => x.title.toLowerCase().includes(q) || x.id.includes(q),
      )
      .map((x) => ({
        kind: "page" as const,
        title: x.title,
        detail: "Navigate",
        icon: x.icon,
        id: x.id,
      }));
    const themes = themeCommands
      .filter((x) => x.title.toLowerCase().includes(q))
      .map((x) => ({
        kind: "theme" as const,
        title: x.title,
        detail: "Appearance",
        icon: Palette,
        id: x.id,
      }));
    const found = allTracks
      .filter((t) =>
        `${t.title} ${t.reciter} ${t.album}`.toLowerCase().includes(q),
      )
      .slice(0, 6)
      .map((t) => ({
        kind: "track" as const,
        title: searchResultTitle(t.title, t.id.startsWith("browser-file:")),
        originalTitle: t.title,
        detail: [t.reciter, t.duration > 0 ? formatTime(t.duration) : null].filter(Boolean).join(" · "),
        artworkUrl: t.artworkUrl ?? null,
        icon: Disc3,
        id: t.id,
      }));
    const actions = current
      ? [
          {
            kind: "action" as const,
            title: "Play or pause playback",
            detail: isNativeDesktop ? "Local audio" : "Available in the installed desktop app",
            icon: playing ? Pause : Play,
            id: "play",
          },
          {
            kind: "action" as const,
            title: favs.includes(current)
              ? "Remove current from favorites"
              : "Favorite current track",
            detail: "Playback",
            icon: Heart,
            id: "favorite",
          },
        ].filter((x) => !q || x.title.toLowerCase().includes(q))
      : [];
    const online = onlineResults.map((t) => ({
      kind: "online" as const,
      title: t.title,
      detail: t.artist ? `${t.artist} · Online catalog` : "Online catalog",
      artworkUrl: t.artworkUrl,
      icon: Globe,
      id: t.slug,
    }));
    const onlineSearch = query.trim().length >= 2
      ? [{
          kind: "online-search" as const,
          title: `Search online catalog for “${query.trim()}”`,
          detail: "IslamicLib catalog",
          icon: Search,
          id: query.trim(),
        }]
      : [];
    const system = [
      {
        kind: "action" as const,
        title: "Report a problem",
        detail: "UI bug, error or suggestion",
        icon: Bug,
        id: "report",
      },
      {
        kind: "action" as const,
        title: "Take the guided tour",
        detail: "A spotlight walkthrough of the essentials",
        icon: Compass,
        id: "tour",
      },
    ].filter((x) => !q || x.title.toLowerCase().includes(q));
    return [...found, ...online, ...onlineSearch, ...pages, ...themes, ...actions, ...system];
  }, [query, current, favs, allTracks, playing, onlineResults]);
  useEffect(() => {
    if (!open) return;
    setQuery("");
    setActive(0);
  }, [open]);
  useEffect(() => {
    if (open) resultsRef.current?.querySelector<HTMLElement>(`[data-result-index="${active}"]`)?.scrollIntoView?.({ block: "nearest" });
  }, [active, open]);
  const run = (command: (typeof commands)[number] | undefined) => {
    if (!command) return;
    if (command.kind === "page") onNavigate(command.id as PageId);
    if (command.kind === "theme") onTheme(command.id as ThemeId);
    if (command.kind === "track") play(command.id);
    if (command.kind === "online") {
      onNavigate("online");
      window.dispatchEvent(new CustomEvent("nl-open-track", { detail: command.id }));
    }
    if (command.kind === "online-search") {
      onNavigate("online");
      window.dispatchEvent(new CustomEvent("nl-catalog-search", { detail: command.id }));
    }
    if (command.kind === "action") {
      if (command.id === "play") toggle();
      else if (command.id === "report") window.dispatchEvent(new CustomEvent("nasheed-open-report"));
      else if (command.id === "tour") openTour();
      else toggleFavorite(current);
    }
    close();
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!open) return;
      if (e.key === "Escape") { e.preventDefault(); close(); }
      if (e.key === "Tab") {
        const dialog = document.getElementById("search-dialog");
        const focusable = dialog?.querySelectorAll<HTMLElement>('input, button:not([disabled])');
        if (focusable?.length) {
          const first = focusable[0]!;
          const last = focusable[focusable.length - 1]!;
          if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
          else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        }
      }
      if (e.key === "ArrowDown" && e.target instanceof HTMLInputElement) {
        e.preventDefault();
        setActive((i) => Math.max(0, Math.min(i + 1, commands.length - 1)));
      }
      if (e.key === "ArrowUp" && e.target instanceof HTMLInputElement) {
        e.preventDefault();
        setActive((i) => Math.max(0, i - 1));
      }
      if (e.key === "Enter" && e.target instanceof HTMLInputElement) {
        e.preventDefault();
        run(commands[active]);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, commands, active]);
  return (
    <>
    <BackdropLease active={open} />
    <AnimatePresence>
      {open && (
        <motion.div
          className="palette-backdrop"
          initial="hidden"
          animate="visible"
          exit="hidden"
          variants={{ visible: {}, hidden: { transition: { when: "afterChildren" } } }}
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) close();
          }}
        >
          <motion.div
            className="palette-dim"
            aria-hidden="true"
            variants={{ hidden: { opacity: 0 }, visible: { opacity: 1 } }}
            transition={{ duration: quietMotion ? 0 : 0.32 }}
          />
          <motion.div
            id="search-dialog"
            ref={panelRef}
            className="palette"
            role="dialog"
            aria-modal="true"
            aria-label="Search recordings and commands"
            style={{ transformOrigin: "top left" }}
            initial={quietMotion ? false : { opacity: 1, ...originTransform, borderRadius: 12 }}
            animate={{ opacity: 1, x: 0, y: 0, scaleX: 1, scaleY: 1, borderRadius: 20 }}
            exit={quietMotion ? { opacity: 0, transition: { duration: 0 } } : {
              ...originTransform,
              borderRadius: 12,
              opacity: 0,
              transition: {
                default: { type: "spring", stiffness: 230, damping: 20, mass: 0.9, delay: 0.08 },
                opacity: { duration: 0.12, delay: 0.52 },
              },
            }}
            transition={quietMotion ? { duration: 0 } : { type: "spring", stiffness: 230, damping: 19, mass: 0.9 }}
          >
            <motion.div
              className="palette-content"
              initial={quietMotion ? false : { opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, transition: { duration: quietMotion ? 0 : 0.08 } }}
              transition={{ duration: quietMotion ? 0 : 0.18, delay: quietMotion ? 0 : 0.2 }}
            >
            <div className="palette-input">
              <Search size={18} />
              <Input
                autoFocus
                aria-label="Search recordings, pages, and themes"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setActive(0);
                }}
                placeholder="Find a recording, page, or theme…"
                className="h-9 border-0 bg-transparent px-0 shadow-none focus-visible:ring-0"
              />
              <kbd>ESC</kbd>
              <button
                className="icon-btn"
                onClick={close}
                aria-label="Close search"
              >
                <X size={17} />
              </button>
            </div>
            <div className="palette-results" ref={resultsRef}>
              {commands.length ? (
                commands.map((c, i) => {
                  const Icon = c.icon;
                  return (
                    <button
                      key={`${c.kind}-${c.id}`}
                      className={`palette-result ${active === i ? "active" : ""}`}
                      data-result-index={i}
                      onMouseEnter={() => setActive(i)}
                      onClick={() => run(c)}
                    >
                      {c.kind === "track" || c.kind === "online" ? (
                        <SearchResultArtwork src={c.artworkUrl} />
                      ) : (
                        <span className="pi"><Icon size={16} /></span>
                      )}
                      <span className="palette-result-copy">
                        <b dir="auto" title={c.kind === "track" ? c.originalTitle : c.title}>{c.title}</b>
                        <small>{c.detail}</small>
                      </span>
                      {i === active ? (
                        <CornerDownLeft size={14} />
                      ) : (
                        <ArrowRight size={14} />
                      )}
                    </button>
                  );
                })
              ) : (
                <div className="palette-empty">
                  No matching recordings or commands.
                </div>
              )}
            </div>
            {currentTrack && (
              <div className="palette-now-playing">
                <span className="palette-now-icon"><Disc3 size={15} /></span>
                <span className="palette-now-copy"><small>{playing ? "NOW PLAYING" : "PAUSED"}</small><b>{currentTrack.title}</b></span>
                <span className="palette-now-hint">Playback continues while you search</span>
              </div>
            )}
            <div className="palette-foot">
              <span><kbd>↑</kbd><kbd>↓</kbd> navigate <kbd>↵</kbd> select</span>
              <span><kbd>{searchShortcut()}</kbd> to search anywhere</span>
            </div>
            </motion.div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
    </>
  );
}

/** Artwork is decorative here: the recording title already names the result. */
function SearchResultArtwork({ src }: { src: string | null }) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const cover = src && src !== failedSrc ? src : "/brand/universal-artwork.jpg";
  return <span className="palette-result-art" aria-hidden="true"><img src={cover} alt="" loading="lazy" draggable={false} onError={() => { if (src && cover === src) setFailedSrc(src); }} /></span>;
}
