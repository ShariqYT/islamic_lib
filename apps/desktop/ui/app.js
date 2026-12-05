"use strict";

/* IslamicLib Player — offline-first local nasheed player.
   The Rust shell provides: scan_folder, pick_folder, default_music_folder,
   open_online, reveal_file commands and the localmedia:// streaming
   protocol (with CORS headers so the Web Audio analyser/EQ can read it).
   Library, playlists, queue, stats and appearance persist in localStorage.
   Layout: sidebar nav | Home shelves / library | Queue·Lyrics·EQ·Playback
   panel, plus an immersive theatre mode and a mini-player mode. */

const STORAGE_KEY = "islamiclib-player-v1";
const BANDS = 56;

const THEMES = [
  { id: "midnight", name: "Midnight", sub: "Deep navy · violet glow", accent: "#6ea8ff", accent2: "#b18cff" },
  { id: "emerald", name: "Emerald", sub: "Night green · gold glow", accent: "#2ee6a8", accent2: "#ffd166" },
  { id: "desert", name: "Desert", sub: "Warm dusk · amber glow", accent: "#ffb454", accent2: "#ff7a59" },
  { id: "rose", name: "Rose Dusk", sub: "Plum night · pink glow", accent: "#ff6fa5", accent2: "#b18cff" },
  { id: "arctic", name: "Arctic", sub: "Light glass · blue glow", accent: "#2563eb", accent2: "#7c3aed" },
];

const ACCENTS = ["#6ea8ff", "#a78bfa", "#34d399", "#f5c451", "#fb7185", "#22d3ee"];

const VIZ_MODES = [
  { id: "bars", name: "Spectrum", desc: "Classic glowing spectrum bars" },
  { id: "wave", name: "Waveform", desc: "Live oscilloscope wave" },
  { id: "circular", name: "Circular", desc: "Radial bars around a glowing core" },
  { id: "orb", name: "Pulse Orb", desc: "Beat-pulsing orb with rings" },
  { id: "mirror", name: "Mirror", desc: "Mirrored spectrum from the centre" },
  { id: "geometry", name: "Geometry", desc: "Rotating sacred-geometry star" },
];

const EQ_BANDS = [
  { label: "60 Hz", f: 60, type: "lowshelf" },
  { label: "250 Hz", f: 250, type: "peaking" },
  { label: "1 kHz", f: 1000, type: "peaking" },
  { label: "4 kHz", f: 4000, type: "peaking" },
  { label: "12 kHz", f: 12000, type: "highshelf" },
];

const EQ_PRESETS = {
  Flat: [0, 0, 0, 0, 0],
  "Bass boost": [7, 4, 0, -1, -1],
  Vocal: [-2, 1, 5, 4, 0],
  Bright: [-1, -1, 1, 5, 7],
  Night: [-4, -2, 0, -1, -3],
};

const AUDIO_EXTS = ["mp3", "wav", "ogg", "oga", "opus", "flac", "m4a", "aac", "wma"];

const els = {
  audio: document.getElementById("audio"),
  trackList: document.getElementById("trackList"),
  libraryWrap: document.getElementById("libraryWrap"),
  homeView: document.getElementById("homeView"),
  homeGreeting: document.getElementById("homeGreeting"),
  homeSub: document.getElementById("homeSub"),
  quickGrid: document.getElementById("quickGrid"),
  recentShelfSec: document.getElementById("recentShelfSec"),
  recentShelf: document.getElementById("recentShelf"),
  favShelfSec: document.getElementById("favShelfSec"),
  favShelf: document.getElementById("favShelf"),
  mostShelfSec: document.getElementById("mostShelfSec"),
  mostShelf: document.getElementById("mostShelf"),
  libraryShelfSec: document.getElementById("libraryShelfSec"),
  libraryShelf: document.getElementById("libraryShelf"),
  emptyState: document.getElementById("emptyState"),
  noResults: document.getElementById("noResults"),
  librarySummary: document.getElementById("librarySummary"),
  libraryCount: document.getElementById("libraryCount"),
  favCount: document.getElementById("favCount"),
  folderList: document.getElementById("folderList"),
  noFolders: document.getElementById("noFolders"),
  playlistList: document.getElementById("playlistList"),
  noPlaylists: document.getElementById("noPlaylists"),
  newPlaylistBtn: document.getElementById("newPlaylistBtn"),
  newPlaylistForm: document.getElementById("newPlaylistForm"),
  newPlaylistName: document.getElementById("newPlaylistName"),
  newPlaylistCancelBtn: document.getElementById("newPlaylistCancelBtn"),
  playlistHeader: document.getElementById("playlistHeader"),
  playlistTitle: document.getElementById("playlistTitle"),
  playlistCount: document.getElementById("playlistCount"),
  deletePlaylistBtn: document.getElementById("deletePlaylistBtn"),
  themeDots: document.getElementById("themeDots"),
  searchInput: document.getElementById("searchInput"),
  sortSelect: document.getElementById("sortSelect"),
  addFolderBtn: document.getElementById("addFolderBtn"),
  rescanBtn: document.getElementById("rescanBtn"),
  onlineBtn: document.getElementById("onlineBtn"),
  emptyAddBtn: document.getElementById("emptyAddBtn"),
  emptyMusicBtn: document.getElementById("emptyMusicBtn"),
  theatreBtn: document.getElementById("theatreBtn"),
  panelBtn: document.getElementById("panelBtn"),
  paneQueue: document.getElementById("paneQueue"),
  paneLyrics: document.getElementById("paneLyrics"),
  paneEq: document.getElementById("paneEq"),
  panePlayback: document.getElementById("panePlayback"),
  queueList: document.getElementById("queueList"),
  queueSummary: document.getElementById("queueSummary"),
  clearQueueBtn: document.getElementById("clearQueueBtn"),
  lyricsLines: document.getElementById("lyricsLines"),
  theatreLyricsLines: document.getElementById("theatreLyricsLines"),
  eqPresets: document.getElementById("eqPresets"),
  eqSliders: document.getElementById("eqSliders"),
  eqNote: document.getElementById("eqNote"),
  crossfadeSelect: document.getElementById("crossfadeSelect"),
  gaplessToggle: document.getElementById("gaplessToggle"),
  speedSelect: document.getElementById("speedSelect"),
  speedSelectBar: document.getElementById("speedSelectBar"),
  miniBtn: document.getElementById("miniBtn"),
  miniBtnPane: document.getElementById("miniBtnPane"),
  settingsBtn: document.getElementById("settingsBtn"),
  openSettingsBtn: document.getElementById("openSettingsBtn"),
  closeSettingsBtn: document.getElementById("closeSettingsBtn"),
  settingsPanel: document.getElementById("settingsPanel"),
  settingsBackdrop: document.getElementById("settingsBackdrop"),
  themeCards: document.getElementById("themeCards"),
  accentSwatches: document.getElementById("accentSwatches"),
  vizOptions: document.getElementById("vizOptions"),
  glowRange: document.getElementById("glowRange"),
  particlesToggle: document.getElementById("particlesToggle"),
  densityRange: document.getElementById("densityRange"),
  navHomeBtn: document.getElementById("navHomeBtn"),
  navLibraryBtn: document.getElementById("navLibraryBtn"),
  navFavBtn: document.getElementById("navFavBtn"),
  vizCanvas: document.getElementById("vizCanvas"),
  particlesCanvas: document.getElementById("particlesCanvas"),
  waveCanvas: document.getElementById("waveCanvas"),
  artwork: document.getElementById("artwork"),
  artworkLetter: document.getElementById("artworkLetter"),
  stageTitle: document.getElementById("stageTitle"),
  stageArtist: document.getElementById("stageArtist"),
  stageAlbum: document.getElementById("stageAlbum"),
  metaDuration: document.getElementById("metaDuration"),
  metaFormat: document.getElementById("metaFormat"),
  metaViz: document.getElementById("metaViz"),
  stagePlayBtn: document.getElementById("stagePlayBtn"),
  stageFavBtn: document.getElementById("stageFavBtn"),
  stageFavIcon: document.getElementById("stageFavIcon"),
  stageLyricsBtn: document.getElementById("stageLyricsBtn"),
  vizCycleBtn: document.getElementById("vizCycleBtn"),
  vizCycleBtn2: document.getElementById("vizCycleBtn2"),
  themeCycleBtn: document.getElementById("themeCycleBtn"),
  playBtn: document.getElementById("playBtn"),
  playIcon: document.getElementById("playIcon"),
  pauseIcon: document.getElementById("pauseIcon"),
  prevBtn: document.getElementById("prevBtn"),
  nextBtn: document.getElementById("nextBtn"),
  shuffleBtn: document.getElementById("shuffleBtn"),
  repeatBtn: document.getElementById("repeatBtn"),
  repeatOne: document.getElementById("repeatOne"),
  seekBar: document.getElementById("seekBar"),
  currentTime: document.getElementById("currentTime"),
  totalTime: document.getElementById("totalTime"),
  volumeBar: document.getElementById("volumeBar"),
  muteBtn: document.getElementById("muteBtn"),
  volWaves: document.getElementById("volWaves"),
  sleepSelect: document.getElementById("sleepSelect"),
  npTitle: document.getElementById("npTitle"),
  npArtist: document.getElementById("npArtist"),
  thumb: document.getElementById("thumb"),
  favBtn: document.getElementById("favBtn"),
  contextMenu: document.getElementById("contextMenu"),
  dropOverlay: document.getElementById("dropOverlay"),
  toast: document.getElementById("toast"),
};

const state = {
  folders: [],
  tracks: [],
  query: "",
  viewKind: "home", // "home" | "library" | "favorites" | "playlist"
  activePlaylistId: null,
  playlists: [], // [{id, name, trackIds: []}]
  queue: [], // ordered track ids = playback order
  stats: {}, // id -> {plays, lastPlayed}
  sortMode: "title",
  favorites: new Set(),
  currentId: null,
  shuffle: false,
  repeat: "off", // "off" | "all" | "one"
  volume: 0.8,
  muted: false,
  sleepEndsAt: 0,
  sleepMode: "off",
  seeking: false,
  lastSaveAt: 0,
  rowsAnimate: false,
  pendingPlaylistTrack: null,
  lyricLines: [],
  lyricIdx: -1,
  waveBars: new Float32Array(140).fill(0.15),
  waveForId: null,
  crossfadeArmed: false,
  crossfadeTargetId: null,
  fadeInEndsAt: 0,
  eq: { gains: [0, 0, 0, 0, 0], preset: "Flat" },
  playback: { crossfade: 0, gapless: true, speed: 1 },
  settings: {
    theme: "midnight",
    accent: "#6ea8ff",
    viz: "bars",
    glow: 1.2,
    particles: true,
    density: 90,
    panelOpen: true,
    panelTab: "queue",
  },
};

let toastTimer = 0;
function showToast(message, isError) {
  els.toast.textContent = message;
  els.toast.classList.toggle("is-error", Boolean(isError));
  els.toast.hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => { els.toast.hidden = true; }, 4200);
}

function hasTauriBridge() {
  return Boolean(
    (window.__TAURI__ && window.__TAURI__.core && window.__TAURI__.core.invoke) ||
    (window.__TAURI_INTERNALS__ && window.__TAURI_INTERNALS__.invoke));
}

/* Browser preview mode: when there is no Tauri bridge (e.g. the UI is
   served over HTTP for a live preview), seed a demo library with
   generated ambient audio so every feature can be tried. Never active
   inside the real desktop app. */
const DEMO_MODE = !hasTauriBridge();

function makePadWavUrl(rootFreq) {
  const sr = 22050;
  const dur = 12;
  const n = sr * dur;
  const buf = new ArrayBuffer(44 + n * 2);
  const v = new DataView(buf);
  const writeStr = (o, str) => { for (let i = 0; i < str.length; i += 1) v.setUint8(o + i, str.charCodeAt(i)); };
  writeStr(0, "RIFF");
  v.setUint32(4, 36 + n * 2, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, sr, true);
  v.setUint32(28, sr * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  writeStr(36, "data");
  v.setUint32(40, n * 2, true);
  const ratios = [1, 1.2599, 1.4983, 2];
  for (let i = 0; i < n; i += 1) {
    const t = i / sr;
    const env = Math.min(1, t / 1.2) * Math.min(1, Math.max(0, (dur - t) / 1.5));
    const trem = 0.85 + 0.15 * Math.sin(2 * Math.PI * 0.4 * t);
    let sample = 0;
    ratios.forEach((r, idx) => {
      sample += Math.sin(2 * Math.PI * rootFreq * r * t + idx * 0.7) * (idx === 0 ? 0.5 : 0.22 / idx);
    });
    sample = Math.max(-1, Math.min(1, sample * env * trem * 0.5));
    v.setInt16(44 + i * 2, Math.round(sample * 32767), true);
  }
  return URL.createObjectURL(new Blob([buf], { type: "audio/wav" }));
}

const DEMO_TRACK_DEFS = [
  ["Ar-Rahman — Heavenly Light", "Demo Nasheed Ensemble", "Sacred Echoes"],
  ["Light Upon Light", "Demo Nasheed Ensemble", "Sacred Echoes"],
  ["Path of the Heart", "Voices of Peace (Demo)", "Journey"],
  ["Ya Allah (Demo)", "Demo Choir", "Devotion"],
  ["Road to Jannah", "Demo Nasheed Ensemble", "Sacred Echoes"],
  ["Peace in Remembrance", "Voices of Peace (Demo)", "Journey"],
  ["Starlit Night Prayer", "Demo Choir", "Devotion"],
  ["Everlasting Mercy", "Demo Nasheed Ensemble", "Sacred Echoes"],
];

function seedDemoTracks() {
  return DEMO_TRACK_DEFS.map(([title, artist, album], i) => {
    const path = `demo://track-${i}`;
    return {
      id: path,
      title,
      artist,
      album,
      duration_secs: 12,
      path,
      lyrics: "",
      demoUrl: makePadWavUrl(174.61 * Math.pow(2, ((i % 5) * 2) / 12)),
    };
  });
}

async function invoke(cmd, args) {
  if (DEMO_MODE) {
    if (cmd === "scan_folder") return seedDemoTracks();
    if (cmd === "pick_folder") return null;
    if (cmd === "default_music_folder") return "Demo Library";
    if (cmd === "open_online") throw new Error("Online Library is unavailable in browser preview mode.");
    if (cmd === "reveal_file") return true;
    return null;
  }
  const payload = args || {};
  if (window.__TAURI__ && window.__TAURI__.core && window.__TAURI__.core.invoke) {
    return window.__TAURI__.core.invoke(cmd, payload);
  }
  if (window.__TAURI_INTERNALS__ && window.__TAURI_INTERNALS__.invoke) {
    return window.__TAURI_INTERNALS__.invoke(cmd, payload);
  }
  throw new Error("Tauri bridge is not available in this window.");
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const ss = String(s).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${ss}` : `${m}:${ss}`;
}

function hashFor(text) {
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) hash = (hash * 31 + text.charCodeAt(i)) | 0;
  return Math.abs(hash);
}

function hueFor(text) {
  return hashFor(text) % 360;
}

function mediaUrl(track) {
  if (track.path.startsWith("demo://")) return track.demoUrl || "";
  return `localmedia://stream?path=${encodeURIComponent(track.path)}`;
}

function trackById(id) {
  return state.tracks.find((t) => t.id === id) || null;
}

function baseVolume() {
  return state.muted ? 0 : state.volume;
}

function save() {
  const now = Date.now();
  if (now - state.lastSaveAt < 250) return;
  state.lastSaveAt = now;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      folders: state.folders,
      tracks: state.tracks.filter((t) => !t.path.startsWith("demo://")),
      shuffle: state.shuffle,
      repeat: state.repeat,
      volume: state.volume,
      currentId: state.currentId,
      favorites: Array.from(state.favorites),
      sortMode: state.sortMode,
      playlists: state.playlists,
      queue: state.queue.filter((id) => !id.startsWith("demo://")),
      stats: state.stats,
      eq: state.eq,
      playback: state.playback,
      settings: state.settings,
      position: Number.isFinite(els.audio.currentTime) ? els.audio.currentTime : 0,
    }));
  } catch {
    // Storage full/unavailable: playback still works, just not remembered.
  }
}

function loadSaved() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const data = JSON.parse(raw);
    if (Array.isArray(data.folders)) state.folders = data.folders;
    if (Array.isArray(data.tracks)) state.tracks = data.tracks;
    if (typeof data.shuffle === "boolean") state.shuffle = data.shuffle;
    if (["off", "all", "one"].includes(data.repeat)) state.repeat = data.repeat;
    if (Number.isFinite(data.volume)) state.volume = Math.min(1, Math.max(0, data.volume));
    if (typeof data.currentId === "string") state.currentId = data.currentId;
    if (Array.isArray(data.favorites)) state.favorites = new Set(data.favorites);
    if (["title", "artist", "duration"].includes(data.sortMode)) state.sortMode = data.sortMode;
    if (Array.isArray(data.playlists)) {
      state.playlists = data.playlists.filter((p) => p && typeof p.name === "string" && Array.isArray(p.trackIds));
    }
    if (Array.isArray(data.queue)) state.queue = data.queue.filter((id) => typeof id === "string");
    if (data.stats && typeof data.stats === "object") state.stats = data.stats;
    if (data.eq && Array.isArray(data.eq.gains) && data.eq.gains.length === 5) {
      state.eq.gains = data.eq.gains.map((g) => Math.min(12, Math.max(-12, Number(g) || 0)));
      if (typeof data.eq.preset === "string") state.eq.preset = data.eq.preset;
    }
    if (data.playback && typeof data.playback === "object") {
      state.playback.crossfade = [0, 2, 4, 6].includes(Number(data.playback.crossfade)) ? Number(data.playback.crossfade) : 0;
      state.playback.gapless = data.playback.gapless !== false;
      const sp = Number(data.playback.speed);
      state.playback.speed = [0.75, 1, 1.25, 1.5, 2].includes(sp) ? sp : 1;
    }
    if (data.settings && typeof data.settings === "object") {
      state.settings = { ...state.settings, ...data.settings };
      if (!THEMES.some((t) => t.id === state.settings.theme)) state.settings.theme = "midnight";
      if (!VIZ_MODES.some((v) => v.id === state.settings.viz)) state.settings.viz = "bars";
      state.settings.glow = Math.min(2.2, Math.max(0, Number(state.settings.glow) || 0));
      state.settings.density = Math.min(220, Math.max(0, Number(state.settings.density) || 0));
      state.settings.particles = state.settings.particles !== false;
      state.settings.panelOpen = state.settings.panelOpen !== false;
      if (!["queue", "lyrics", "eq", "playback"].includes(state.settings.panelTab)) state.settings.panelTab = "queue";
    }
    return data;
  } catch {
    return null;
  }
}

function visibleTracks() {
  let list;
  if (state.viewKind === "playlist") {
    const pl = state.playlists.find((p) => p.id === state.activePlaylistId);
    list = pl ? pl.trackIds.map(trackById).filter(Boolean) : [];
  } else if (state.viewKind === "favorites") {
    list = state.tracks.filter((t) => state.favorites.has(t.id));
  } else {
    list = state.tracks.slice();
  }
  const q = state.query.trim().toLowerCase();
  if (q) {
    list = list.filter((t) =>
      `${t.title} ${t.artist} ${t.album} ${t.path}`.toLowerCase().includes(q));
  }
  if (state.viewKind !== "playlist") {
    if (state.sortMode === "artist") {
      list.sort((a, b) =>
        a.artist.toLowerCase().localeCompare(b.artist.toLowerCase()) ||
        a.title.toLowerCase().localeCompare(b.title.toLowerCase()) ||
        a.path.localeCompare(b.path));
    } else if (state.sortMode === "duration") {
      list.sort((a, b) => (a.duration_secs || 0) - (b.duration_secs || 0) || a.title.localeCompare(b.title));
    } else {
      list.sort((a, b) =>
        a.title.toLowerCase().localeCompare(b.title.toLowerCase()) ||
        a.artist.toLowerCase().localeCompare(b.artist.toLowerCase()) ||
        a.path.localeCompare(b.path));
    }
  }
  return list;
}

function currentTrack() {
  return trackById(state.currentId);
}

function folderName(path) {
  const parts = path.split(/[\\/]/).filter(Boolean);
  return parts.length ? parts[parts.length - 1] : path;
}

function gradientFor(track) {
  const hue = hueFor(`${track.title} ${track.artist}`);
  return `linear-gradient(150deg, hsl(${hue} 72% 46%), hsl(${(hue + 55) % 360} 78% 58%) 60%, ${state.settings.accent})`;
}

/* ---------------- Sidebar: folders & playlists ---------------- */

function renderFolders() {
  els.noFolders.hidden = state.folders.length > 0;
  const fragment = document.createDocumentFragment();
  state.folders.forEach((folder, index) => {
    const li = document.createElement("li");
    li.className = "folder-item";
    li.title = folder;
    const icon = document.createElement("span");
    icon.setAttribute("aria-hidden", "true");
    icon.innerHTML =
      '<svg viewBox="0 0 24 24" width="15" height="15"><path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>';
    const name = document.createElement("span");
    name.className = "folder-name";
    name.textContent = folderName(folder);
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "folder-remove";
    remove.dataset.removeIndex = String(index);
    remove.title = `Remove folder ${folder}`;
    remove.setAttribute("aria-label", `Remove folder ${folderName(folder)}`);
    remove.textContent = "×";
    li.append(icon, name, remove);
    fragment.appendChild(li);
  });
  els.folderList.replaceChildren(fragment);
}

function renderPlaylists() {
  els.noPlaylists.hidden = state.playlists.length > 0;
  const fragment = document.createDocumentFragment();
  for (const pl of state.playlists) {
    const li = document.createElement("li");
    const active = state.viewKind === "playlist" && state.activePlaylistId === pl.id;
    li.className = "folder-item playlist-item" + (active ? " is-active" : "");
    const icon = document.createElement("span");
    icon.setAttribute("aria-hidden", "true");
    icon.innerHTML =
      '<svg viewBox="0 0 24 24" width="15" height="15"><path d="M4 6h16M4 12h16M4 18h10" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
    const name = document.createElement("span");
    name.className = "folder-name";
    name.textContent = pl.name;
    const count = document.createElement("span");
    count.className = "playlist-count";
    count.textContent = String(pl.trackIds.filter((id) => trackById(id)).length);
    const del = document.createElement("button");
    del.type = "button";
    del.className = "folder-remove";
    del.textContent = "×";
    del.title = `Delete playlist “${pl.name}”`;
    del.setAttribute("aria-label", `Delete playlist ${pl.name}`);
    del.addEventListener("click", (event) => {
      event.stopPropagation();
      deletePlaylist(pl.id);
    });
    li.append(icon, name, count, del);
    li.addEventListener("click", () => setView("playlist", pl.id));
    fragment.appendChild(li);
  }
  els.playlistList.replaceChildren(fragment);
}

function createPlaylist(name, trackId) {
  const pl = {
    id: `pl-${Date.now()}-${Math.floor(Math.random() * 100000)}`,
    name: (name || "").trim() || "New playlist",
    trackIds: trackId ? [trackId] : [],
  };
  state.playlists.push(pl);
  save();
  renderPlaylists();
  return pl;
}

function addToPlaylist(playlistId, trackId) {
  const pl = state.playlists.find((p) => p.id === playlistId);
  if (!pl) return;
  if (!pl.trackIds.includes(trackId)) pl.trackIds.push(trackId);
  save();
  renderPlaylists();
  if (state.viewKind === "playlist" && state.activePlaylistId === playlistId) render();
}

function removeFromPlaylist(playlistId, trackId) {
  const pl = state.playlists.find((p) => p.id === playlistId);
  if (!pl) return;
  pl.trackIds = pl.trackIds.filter((id) => id !== trackId);
  save();
  renderPlaylists();
  render();
}

function deletePlaylist(playlistId) {
  const pl = state.playlists.find((p) => p.id === playlistId);
  state.playlists = state.playlists.filter((p) => p.id !== playlistId);
  if (state.activePlaylistId === playlistId) {
    state.activePlaylistId = null;
    if (state.viewKind === "playlist") state.viewKind = "library";
  }
  save();
  render();
  showToast(pl ? `Deleted playlist “${pl.name}”.` : "Playlist deleted.");
}

function openNewPlaylistForm(trackId) {
  state.pendingPlaylistTrack = trackId || null;
  els.newPlaylistForm.hidden = false;
  els.newPlaylistName.value = "";
  els.newPlaylistName.focus();
}

/* ---------------- Views & Home ---------------- */

function setView(kind, playlistId) {
  state.viewKind = kind;
  if (playlistId) state.activePlaylistId = playlistId;
  state.rowsAnimate = true;
  closeContextMenu();
  render();
  els.trackList.scrollTop = 0;
}

function greetingText() {
  const h = new Date().getHours();
  return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
}

function titleSorted(list) {
  return list.slice().sort((a, b) =>
    a.title.toLowerCase().localeCompare(b.title.toLowerCase()) ||
    a.artist.toLowerCase().localeCompare(b.artist.toLowerCase()));
}

function buildShelf(sectionEl, rowEl, list) {
  sectionEl.hidden = !list.length;
  rowEl.innerHTML = "";
  const ids = list.map((t) => t.id);
  for (const track of list) {
    const card = document.createElement("div");
    card.className = "home-card";
    card.dataset.id = track.id;
    card.setAttribute("role", "button");
    card.setAttribute("tabindex", "0");
    card.setAttribute("aria-label", `Play ${track.title} by ${track.artist}`);
    const thumb = document.createElement("div");
    thumb.className = "home-thumb";
    thumb.style.background = gradientFor(track);
    const letter = document.createElement("span");
    letter.textContent = (track.title.trim()[0] || "☾").toUpperCase();
    const playBtn = document.createElement("button");
    playBtn.type = "button";
    playBtn.className = "home-play";
    playBtn.title = `Play ${track.title}`;
    playBtn.setAttribute("aria-label", `Play ${track.title}`);
    playBtn.innerHTML =
      '<svg viewBox="0 0 24 24" width="18" height="18"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>';
    playBtn.addEventListener("click", (event) => {
      event.stopPropagation();
      startTrack(track.id, { queueIds: ids });
    });
    thumb.append(letter, playBtn);
    const title = document.createElement("div");
    title.className = "home-card-title";
    title.textContent = track.title;
    const artist = document.createElement("div");
    artist.className = "home-card-artist";
    artist.textContent = track.artist || "Unknown artist";
    card.append(thumb, title, artist);
    card.addEventListener("click", () => startTrack(track.id, { queueIds: ids }));
    card.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        startTrack(track.id, { queueIds: ids });
      }
    });
    rowEl.appendChild(card);
  }
}

function renderHome() {
  els.homeGreeting.textContent = greetingText();
  els.homeSub.textContent = state.tracks.length
    ? `${state.tracks.length} tracks · ${state.folders.length} folder${state.folders.length === 1 ? "" : "s"} · offline ready`
    : "Add a folder to start listening offline";

  const recent = state.tracks
    .filter((t) => state.stats[t.id] && state.stats[t.id].lastPlayed)
    .sort((a, b) => (state.stats[b.id]?.lastPlayed || 0) - (state.stats[a.id]?.lastPlayed || 0));

  // Quick picks: favorites first, then recent, then library.
  const quick = [];
  const seen = new Set();
  const addQuick = (t) => {
    if (t && !seen.has(t.id)) {
      seen.add(t.id);
      quick.push(t);
    }
  };
  titleSorted(state.tracks.filter((t) => state.favorites.has(t.id))).slice(0, 3).forEach(addQuick);
  recent.forEach(addQuick);
  titleSorted(state.tracks).forEach(addQuick);
  const quickTop = quick.slice(0, 6);
  const quickIds = quickTop.map((t) => t.id);
  els.quickGrid.innerHTML = "";
  els.quickGrid.style.display = quickTop.length ? "" : "none";
  for (const track of quickTop) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "quick-item";
    btn.dataset.id = track.id;
    const thumb = document.createElement("span");
    thumb.className = "quick-thumb";
    thumb.style.background = gradientFor(track);
    thumb.textContent = (track.title.trim()[0] || "☾").toUpperCase();
    const text = document.createElement("span");
    text.className = "quick-text";
    const strong = document.createElement("strong");
    strong.textContent = track.title;
    const span = document.createElement("span");
    span.textContent = track.artist || "Unknown artist";
    text.append(strong, span);
    const dur = document.createElement("span");
    dur.className = "quick-dur";
    dur.textContent = track.duration_secs > 0 ? formatTime(track.duration_secs) : "";
    btn.append(thumb, text, dur);
    btn.addEventListener("click", () => startTrack(track.id, { queueIds: quickIds }));
    els.quickGrid.appendChild(btn);
  }

  buildShelf(els.recentShelfSec, els.recentShelf, recent.slice(0, 12));
  buildShelf(els.favShelfSec, els.favShelf, titleSorted(state.tracks.filter((t) => state.favorites.has(t.id))).slice(0, 12));
  buildShelf(
    els.mostShelfSec,
    els.mostShelf,
    state.tracks
      .filter((t) => (state.stats[t.id]?.plays || 0) >= 2)
      .sort((a, b) => (state.stats[b.id]?.plays || 0) - (state.stats[a.id]?.plays || 0))
      .slice(0, 12),
  );
  buildShelf(els.libraryShelfSec, els.libraryShelf, titleSorted(state.tracks).slice(0, 12));
}

/* ---------------- Library list rendering ---------------- */

function render() {
  const list = visibleTracks();
  const hasLibrary = state.tracks.length > 0 || state.folders.length > 0;
  els.emptyState.hidden = hasLibrary;
  els.homeView.hidden = !hasLibrary || state.viewKind !== "home";
  els.libraryWrap.hidden = !hasLibrary || state.viewKind === "home";

  const isPlaylist = state.viewKind === "playlist";
  els.playlistHeader.hidden = !isPlaylist;
  if (isPlaylist) {
    const pl = state.playlists.find((p) => p.id === state.activePlaylistId);
    els.playlistTitle.textContent = pl ? pl.name : "Playlist";
    const n = pl ? pl.trackIds.filter((id) => trackById(id)).length : 0;
    els.playlistCount.textContent = `${n} track${n === 1 ? "" : "s"}`;
  }

  const showNoResults = hasLibrary && state.viewKind !== "home" && list.length === 0;
  els.noResults.hidden = !showNoResults;
  if (showNoResults) {
    els.noResults.textContent = state.viewKind === "favorites" && !state.query.trim()
      ? "No favorites yet — tap the heart on any track to add it here."
      : isPlaylist && !state.query.trim()
        ? "This playlist is empty. Right-click a track anywhere and choose “Add to playlist”."
        : "No tracks match your search.";
  }

  const folderText = state.folders.length === 1 ? "1 folder" : `${state.folders.length} folders`;
  els.librarySummary.textContent = state.tracks.length
    ? `${state.tracks.length} tracks · ${folderText}`
    : "No folders yet";
  els.libraryCount.textContent = String(state.tracks.length);
  els.favCount.textContent = String(state.tracks.filter((t) => state.favorites.has(t.id)).length);
  els.navHomeBtn.classList.toggle("is-active", state.viewKind === "home");
  els.navLibraryBtn.classList.toggle("is-active", state.viewKind === "library");
  els.navFavBtn.classList.toggle("is-active", state.viewKind === "favorites");

  renderFolders();
  renderPlaylists();
  renderHome();

  const scrollTop = els.trackList.scrollTop;
  const fragment = document.createDocumentFragment();
  list.forEach((track, index) => {
    const li = document.createElement("li");
    li.className = "track-row" + (track.id === state.currentId ? " is-current" : "");
    if (state.rowsAnimate) li.classList.add("anim");
    if (track.id === state.currentId && !els.audio.paused) li.classList.add("is-playing");
    li.dataset.id = track.id;
    li.setAttribute("role", "button");
    li.setAttribute("tabindex", "0");
    li.setAttribute("aria-label", `${track.title} by ${track.artist}`);
    if (state.rowsAnimate) li.style.animationDelay = `${Math.min(index * 15, 240)}ms`;

    const playCell = document.createElement("span");
    playCell.className = "col-play row-play";
    playCell.innerHTML =
      `<span class="row-num">${index + 1}</span>` +
      `<span class="eq" aria-hidden="true"><i></i><i></i><i></i></span>` +
      `<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>`;

    const title = document.createElement("span");
    title.className = "col-title t-title";
    title.textContent = track.title;

    const artist = document.createElement("span");
    artist.className = "col-artist t-artist";
    artist.textContent = track.artist;

    const album = document.createElement("span");
    album.className = "col-album t-album";
    album.textContent = track.album || "";

    const dur = document.createElement("span");
    dur.className = "col-dur t-dur";
    dur.textContent = track.duration_secs > 0 ? formatTime(track.duration_secs) : "--:--";

    const fav = document.createElement("button");
    fav.type = "button";
    fav.className = "col-fav row-fav";
    if (isPlaylist) {
      fav.textContent = "×";
      fav.title = "Remove from playlist";
      fav.setAttribute("aria-label", `Remove ${track.title} from playlist`);
      fav.addEventListener("click", (event) => {
        event.stopPropagation();
        removeFromPlaylist(state.activePlaylistId, track.id);
      });
    } else {
      const isFav = state.favorites.has(track.id);
      fav.classList.toggle("is-fav", isFav);
      fav.textContent = isFav ? "♥" : "♡";
      fav.title = isFav ? "Remove from favorites" : "Add to favorites";
      fav.setAttribute("aria-label", fav.title);
      fav.addEventListener("click", (event) => {
        event.stopPropagation();
        toggleFavorite(track.id);
      });
    }

    li.append(playCell, title, artist, album, dur, fav);
    li.addEventListener("click", () => playRowClick(track.id));
    li.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        playRowClick(track.id);
      }
    });
    fragment.appendChild(li);
  });
  els.trackList.replaceChildren(fragment);
  els.trackList.scrollTop = scrollTop;
  state.rowsAnimate = false;

  renderQueue();
}

function toggleFavorite(id) {
  if (state.favorites.has(id)) state.favorites.delete(id);
  else state.favorites.add(id);
  save();
  render();
  updateNowPlaying();
}

/* ---------------- Queue ---------------- */

function renderQueue() {
  state.queue = state.queue.filter((id) => trackById(id));
  els.queueSummary.textContent = state.queue.length
    ? `${state.queue.length} in queue`
    : "Nothing queued";
  els.queueList.innerHTML = "";
  if (!state.queue.length) {
    const li = document.createElement("li");
    li.className = "queue-empty";
    li.textContent = "Play something and your queue will appear here. Right-click a track → “Play next”.";
    els.queueList.appendChild(li);
    return;
  }
  state.queue.forEach((id, i) => {
    const track = trackById(id);
    if (!track) return;
    const isCurrent = id === state.currentId;
    const li = document.createElement("li");
    li.className = "queue-row" + (isCurrent ? " is-current" : "");
    const num = document.createElement("span");
    num.className = "queue-num";
    num.textContent = isCurrent ? "▶" : String(i + 1);
    const text = document.createElement("span");
    text.className = "queue-text";
    const strong = document.createElement("strong");
    strong.textContent = track.title;
    const span = document.createElement("span");
    span.textContent = track.artist || "";
    text.append(strong, span);
    const dur = document.createElement("span");
    dur.className = "queue-dur";
    dur.textContent = track.duration_secs > 0 ? formatTime(track.duration_secs) : "--:--";
    li.append(num, text, dur);
    if (!isCurrent) {
      const rm = document.createElement("button");
      rm.type = "button";
      rm.className = "queue-remove";
      rm.textContent = "×";
      rm.title = "Remove from queue";
      rm.setAttribute("aria-label", `Remove ${track.title} from queue`);
      rm.addEventListener("click", (event) => {
        event.stopPropagation();
        state.queue = state.queue.filter((q) => q !== id);
        renderQueue();
        save();
      });
      li.appendChild(rm);
    }
    li.addEventListener("click", () => startTrack(id, { keepQueue: true }));
    els.queueList.appendChild(li);
  });
}

function insertPlayNext(id) {
  if (!state.queue.length) state.queue = visibleTracks().map((t) => t.id);
  const idx = state.queue.indexOf(state.currentId);
  if (idx >= 0) state.queue.splice(idx + 1, 0, id);
  else state.queue.unshift(id);
  renderQueue();
  save();
  const track = trackById(id);
  showToast(track ? `“${track.title}” will play next.` : "Queued to play next.");
}

/* ---------------- Now playing / playback core ---------------- */

function genWaveBars(track) {
  const bars = new Float32Array(140);
  if (!track) {
    bars.fill(0.15);
    return bars;
  }
  const seed = hashFor(track.id);
  let v = 0.5;
  for (let i = 0; i < bars.length; i += 1) {
    const n = noise2(seed + i * 3.7, 11);
    const env = 0.35 + 0.65 * Math.abs(Math.sin(i * 0.09 + (seed % 7)));
    v = v * 0.55 + n * 0.7;
    bars[i] = Math.min(1, Math.max(0.08, (v * 0.75 + 0.18) * env));
  }
  return bars;
}

function updateNowPlaying() {
  const track = currentTrack();
  const playing = !els.audio.paused && !els.audio.ended;
  if (track) {
    els.npTitle.textContent = track.title;
    els.npArtist.textContent = track.artist;
    els.stageTitle.textContent = track.title;
    els.stageArtist.textContent = track.artist || "Unknown artist";
    els.stageAlbum.textContent = track.album || "";
    const gradient = gradientFor(track);
    els.thumb.style.background = gradient;
    els.artwork.style.background = gradient;
    els.artworkLetter.textContent = (track.title.trim()[0] || "☾").toUpperCase();
    const hue = hueFor(`${track.title} ${track.artist}`);
    document.body.style.setProperty("--amb-a", `hsl(${hue} 85% 55%)`);
    document.body.style.setProperty("--amb-b", `hsl(${(hue + 55) % 360} 85% 60%)`);
    if (state.waveForId !== track.id) {
      state.waveForId = track.id;
      state.waveBars = genWaveBars(track);
    }
    const dur = track.duration_secs > 0 ? track.duration_secs : els.audio.duration;
    if (Number.isFinite(dur) && dur > 0) {
      els.metaDuration.hidden = false;
      els.metaDuration.textContent = formatTime(dur);
    } else {
      els.metaDuration.hidden = true;
    }
    const ext = (track.path.split(".").pop() || "").toUpperCase();
    if (ext && ext.length <= 5) {
      els.metaFormat.hidden = false;
      els.metaFormat.textContent = ext;
    } else {
      els.metaFormat.hidden = true;
    }
  } else {
    els.npTitle.textContent = "Nothing playing";
    const hint = state.tracks.length
      ? "Pick a track to start listening offline"
      : "Add a folder to start listening offline";
    els.npArtist.textContent = hint;
    els.stageTitle.textContent = "Nothing playing";
    els.stageArtist.textContent = hint;
    els.stageAlbum.textContent = "";
    els.thumb.style.background = "";
    els.artwork.style.background = "";
    els.artworkLetter.textContent = "☾";
    document.body.style.removeProperty("--amb-a");
    document.body.style.removeProperty("--amb-b");
    els.metaDuration.hidden = true;
    els.metaFormat.hidden = true;
    if (state.waveForId !== null) {
      state.waveForId = null;
      state.waveBars = genWaveBars(null);
    }
  }
  const isFav = track ? state.favorites.has(track.id) : false;
  els.favBtn.setAttribute("aria-pressed", isFav ? "true" : "false");
  els.stageFavBtn.setAttribute("aria-pressed", isFav ? "true" : "false");
  els.stageFavIcon.textContent = isFav ? "♥" : "♡";
  els.playIcon.hidden = playing;
  els.pauseIcon.hidden = !playing;
  els.stagePlayBtn.textContent = playing ? "Pause" : "Play";
  els.artwork.classList.toggle("is-playing", playing);
}

function updateMediaSession() {
  if (!("mediaSession" in navigator)) return;
  const track = currentTrack();
  if (!track) {
    navigator.mediaSession.metadata = null;
    return;
  }
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: track.title,
      artist: track.artist,
      album: track.album || "IslamicLib Player",
      artwork: [{ src: "icon-192.png", sizes: "192x192", type: "image/png" }],
    });
  } catch {
    // Older WebView: metadata is optional.
  }
}

function startTrack(id, opts = {}) {
  const track = trackById(id);
  if (!track) return;
  if (!opts.keepQueue) {
    state.queue = (opts.queueIds ? opts.queueIds.slice() : visibleTracks().map((t) => t.id))
      .filter((qid) => trackById(qid));
    if (!state.queue.includes(id)) state.queue.unshift(id);
  }
  state.currentId = id;
  state.crossfadeArmed = false;
  state.crossfadeTargetId = null;
  const st = state.stats[id] || { plays: 0, lastPlayed: 0 };
  st.plays += 1;
  st.lastPlayed = Date.now();
  state.stats[id] = st;
  ensureAudioGraph();
  els.audio.src = mediaUrl(track);
  els.audio.playbackRate = state.playback.speed;
  els.audio.play().catch(() => {
    showToast(`Could not play "${track.title}". The file format may not be supported by WebView2.`, true);
  });
  updateNowPlaying();
  updateMediaSession();
  render();
  renderLyrics();
  const row = els.trackList.querySelector(`[data-id="${CSS.escape(id)}"]`);
  if (row) row.scrollIntoView({ block: "nearest" });
  save();
}

function playRowClick(id) {
  if (id === state.currentId && !els.audio.paused) {
    els.audio.currentTime = 0;
    return;
  }
  if (id === state.currentId && els.audio.paused && els.audio.src) {
    togglePlay();
    return;
  }
  startTrack(id);
}

function togglePlay() {
  if (!state.currentId) {
    const list = visibleTracks();
    if (list.length) startTrack(list[0].id);
    return;
  }
  if (els.audio.paused) {
    ensureAudioGraph();
    els.audio.play().catch(() => showToast("Playback failed. The file format may not be supported.", true));
  } else {
    els.audio.pause();
  }
}

function stepFromQueue(delta) {
  const q = state.queue.filter((id) => trackById(id));
  if (!q.length) return null;
  const current = q.indexOf(state.currentId);
  if (state.shuffle && q.length > 1) {
    let pick = current;
    while (pick === current) pick = Math.floor(Math.random() * q.length);
    return q[pick];
  }
  if (current === -1) return delta > 0 ? q[0] : q[q.length - 1];
  const n = current + delta;
  if (n < 0 || n >= q.length) {
    if (state.repeat === "all") return q[(n + q.length) % q.length];
    return null;
  }
  return q[n];
}

function next(manual) {
  if (state.repeat === "one" && !manual) {
    els.audio.currentTime = 0;
    els.audio.play().catch(() => {});
    return;
  }
  const id = stepFromQueue(1);
  if (id) {
    startTrack(id, { keepQueue: true });
  } else {
    els.audio.pause();
    els.audio.currentTime = 0;
    updateNowPlaying();
  }
}

function previous() {
  if (els.audio.currentTime > 3) {
    els.audio.currentTime = 0;
    return;
  }
  const id = stepFromQueue(-1);
  if (id) startTrack(id, { keepQueue: true });
}

/* Crossfade: in the RAF loop, fade the volume out over the last seconds
   of the track, switch, then fade back in. */
function handleCrossfadeFrame() {
  const cf = state.playback.crossfade;
  if (els.audio.paused) {
    if (state.fadeInEndsAt) state.fadeInEndsAt = 0;
    if (els.audio.volume !== baseVolume()) els.audio.volume = baseVolume();
    return;
  }
  if (state.fadeInEndsAt) {
    const now = performance.now();
    const p = Math.min(1, Math.max(0, 1 - (state.fadeInEndsAt - now) / 900));
    els.audio.volume = baseVolume() * p;
    if (p >= 1) {
      state.fadeInEndsAt = 0;
      els.audio.volume = baseVolume();
    }
    return;
  }
  if (!cf || state.repeat === "one" || !state.currentId) return;
  const d = els.audio.duration;
  if (!Number.isFinite(d) || d <= 0) return;
  const remaining = d - els.audio.currentTime;
  if (remaining > cf + 0.5) {
    state.crossfadeArmed = false;
    if (els.audio.volume !== baseVolume()) els.audio.volume = baseVolume();
    return;
  }
  if (!state.crossfadeArmed) {
    if (remaining <= cf) {
      const nid = stepFromQueue(1);
      if (nid) {
        state.crossfadeArmed = true;
        state.crossfadeTargetId = nid;
      }
    }
    return;
  }
  els.audio.volume = baseVolume() * Math.max(0, remaining / cf);
  if (remaining <= 0.06) {
    const nid = state.crossfadeTargetId;
    state.crossfadeArmed = false;
    state.crossfadeTargetId = null;
    if (nid) {
      startTrack(nid, { keepQueue: true });
      state.fadeInEndsAt = performance.now() + 900;
    }
  }
}

/* ---------------- Library scanning ---------------- */

async function scanFolderIntoLibrary(path) {
  const found = await invoke("scan_folder", { path });
  const byId = new Map(state.tracks.map((t) => [t.id, t]));
  for (const track of found) byId.set(track.id, track);
  state.tracks = Array.from(byId.values());
  return found.length;
}

async function addFolder() {
  let picked = null;
  try {
    picked = await invoke("pick_folder");
  } catch {
    showToast("Could not open the folder picker.", true);
    return;
  }
  if (!picked) return;
  if (!state.folders.includes(picked)) state.folders.push(picked);
  try {
    const count = await scanFolderIntoLibrary(picked);
    showToast(count ? `Added ${count} track${count === 1 ? "" : "s"} from that folder.` : "No audio files found in that folder.");
  } catch (error) {
    showToast(`Could not read that folder: ${error}`, true);
  }
  render();
  save();
}

async function useMusicFolder() {
  let music = null;
  try {
    music = await invoke("default_music_folder");
  } catch {
    // fall through to picker
  }
  if (!music) {
    await addFolder();
    return;
  }
  if (!state.folders.includes(music)) state.folders.push(music);
  try {
    const count = await scanFolderIntoLibrary(music);
    showToast(count ? `Found ${count} track${count === 1 ? "" : "s"} in your Music folder.` : "No audio files found in your Music folder.");
  } catch (error) {
    showToast(`Could not read your Music folder: ${error}`, true);
  }
  render();
  save();
}

async function rescanAll() {
  if (!state.folders.length) {
    await useMusicFolder();
    return;
  }
  showToast("Rescanning your folders…");
  for (const folder of state.folders.slice()) {
    try {
      await scanFolderIntoLibrary(folder);
    } catch {
      // Folder may have moved; keep the saved entries and continue.
    }
  }
  render();
  renderLyrics();
  save();
  showToast(`Library updated: ${state.tracks.length} tracks.`);
}

async function handleDroppedPaths(paths) {
  const folders = new Set();
  const fileTargets = [];
  for (const p of paths) {
    const base = p.split(/[\\/]/).pop() || "";
    const ext = (base.split(".").pop() || "").toLowerCase();
    if (AUDIO_EXTS.includes(ext)) {
      fileTargets.push(p);
      const parent = p.slice(0, p.length - base.length).replace(/[\\/]$/, "");
      if (parent) folders.add(parent);
    } else {
      folders.add(p);
    }
  }
  let total = 0;
  for (const folder of folders) {
    if (!state.folders.includes(folder)) state.folders.push(folder);
    try {
      total += await scanFolderIntoLibrary(folder);
    } catch {
      // Not a readable folder; skip it.
    }
  }
  render();
  save();
  if (fileTargets.length) {
    const t = state.tracks.find((tr) => fileTargets.includes(tr.path));
    if (t) {
      startTrack(t.id);
      showToast("Added and playing the dropped track.");
      return;
    }
  }
  showToast(total ? `Added ${total} track${total === 1 ? "" : "s"} from drop.` : "No audio files found in the dropped items.");
}

function applyRepeatUI() {
  els.repeatBtn.setAttribute("aria-pressed", state.repeat !== "off" ? "true" : "false");
  els.repeatBtn.title = `Repeat: ${state.repeat === "one" ? "one track" : state.repeat}`;
  els.repeatOne.hidden = state.repeat !== "one";
}

function applyShuffleUI() {
  els.shuffleBtn.setAttribute("aria-pressed", state.shuffle ? "true" : "false");
}

function applyVolumeUI() {
  els.audio.volume = baseVolume();
  els.audio.muted = state.muted;
  els.volumeBar.value = String(state.muted ? 0 : state.volume);
  els.volumeBar.style.setProperty("--fill", `${(state.muted ? 0 : state.volume) * 100}%`);
  els.muteBtn.setAttribute("aria-pressed", state.muted ? "true" : "false");
  els.volWaves.style.opacity = state.muted || state.volume === 0 ? "0.25" : "1";
}

function armSleepTimer() {
  state.sleepMode = els.sleepSelect.value;
  if (state.sleepMode === "off" || state.sleepMode === "track") {
    state.sleepEndsAt = 0;
    return;
  }
  const minutes = Number(state.sleepMode);
  if (Number.isFinite(minutes) && minutes > 0) {
    state.sleepEndsAt = Date.now() + minutes * 60 * 1000;
  }
}

window.setInterval(() => {
  if (state.sleepEndsAt && Date.now() >= state.sleepEndsAt) {
    state.sleepEndsAt = 0;
    els.sleepSelect.value = "off";
    state.sleepMode = "off";
    els.audio.pause();
    showToast("Sleep timer: playback paused.");
  }
}, 1000);

/* ---------------- Audio graph (EQ + analyser) ---------------- */

let audioCtx = null;
let analyser = null;
let eqNodes = [];
let freqData = null;
let timeData = null;
let graphBroken = false;
let silentFrames = 0;
const smoothBands = new Float32Array(BANDS);
const waveFloat = new Float32Array(256);
let cssColors = { accent: "#6ea8ff", accent2: "#b18cff" };

function updateEqAvailability() {
  els.eqNote.hidden = !(graphBroken || !analyser);
}

function ensureAudioGraph() {
  if (audioCtx || graphBroken) {
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
    updateEqAvailability();
    return;
  }
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) {
      graphBroken = true;
      updateEqAvailability();
      return;
    }
    audioCtx = new Ctx();
    const source = audioCtx.createMediaElementSource(els.audio);
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 512;
    analyser.smoothingTimeConstant = 0.82;
    eqNodes = [];
    let last = source;
    EQ_BANDS.forEach((band, i) => {
      const f = audioCtx.createBiquadFilter();
      f.type = band.type;
      f.frequency.value = band.f;
      f.Q.value = 1.1;
      f.gain.value = state.eq.gains[i] || 0;
      last.connect(f);
      last = f;
      eqNodes.push(f);
    });
    last.connect(analyser);
    analyser.connect(audioCtx.destination);
    freqData = new Uint8Array(analyser.frequencyBinCount);
    timeData = new Uint8Array(analyser.fftSize);
    if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
  } catch {
    graphBroken = true;
    audioCtx = null;
    analyser = null;
    eqNodes = [];
  }
  updateEqAvailability();
}

function applyEqToGraph() {
  if (!audioCtx || !eqNodes.length) return;
  eqNodes.forEach((node, i) => {
    const g = state.eq.gains[i] || 0;
    try {
      node.gain.setTargetAtTime(g, audioCtx.currentTime, 0.03);
    } catch {
      node.gain.value = g;
    }
  });
}

/* If the analysed stream turns out silent (should not happen with the
   CORS headers on localmedia://), swap in a fresh plain <audio> element
   so playback is never routed through a dead graph. */
function replaceAudioElementFallback() {
  if (graphBroken) return;
  graphBroken = true;
  const old = els.audio;
  const wasPlaying = !old.paused;
  const src = old.src;
  const at = old.currentTime;
  const nu = document.createElement("audio");
  nu.id = "audio";
  nu.preload = "metadata";
  nu.volume = old.volume;
  nu.muted = old.muted;
  nu.playbackRate = old.playbackRate;
  old.pause();
  old.replaceWith(nu);
  els.audio = nu;
  wireAudioEvents(nu);
  analyser = null;
  eqNodes = [];
  if (audioCtx) {
    audioCtx.close().catch(() => {});
    audioCtx = null;
  }
  updateEqAvailability();
  if (src) {
    nu.src = src;
    nu.currentTime = at;
    if (wasPlaying) nu.play().catch(() => {});
  }
}

function noise2(a, b) {
  const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function syntheticLevels(tSec, playing) {
  const track = currentTrack();
  const seed = track ? hashFor(track.id) : 7;
  const bpm = 92 + (seed % 44);
  const phase = (tSec * bpm / 60) % 1;
  const pulse = Math.exp(-phase * 5.5);
  const amp = playing ? 1 : (track ? 0.05 : 0.015);
  let bass = 0;
  for (let i = 0; i < BANDS; i += 1) {
    const fall = Math.exp(-i / 13);
    const wob = Math.abs(Math.sin(tSec * 1.9 + i * 0.85 + (seed % 10)));
    const n = noise2(i * 7 + seed, Math.floor(tSec * 7));
    let v = (0.1 + pulse * 0.8 * fall + wob * 0.34 * Math.exp(-i / 26) + n * 0.16) * amp;
    v = Math.max(0.02, Math.min(1, v));
    smoothBands[i] += (v - smoothBands[i]) * (v > smoothBands[i] ? 0.55 : 0.18);
    if (i < 6) bass += smoothBands[i];
  }
  bass = (bass / 6) * (0.65 + pulse * 0.5) * amp;
  for (let i = 0; i < waveFloat.length; i += 1) {
    const p = i / waveFloat.length;
    waveFloat[i] = amp * (0.55 * Math.sin(2 * Math.PI * (2 * p + tSec * 1.4)) +
      0.3 * Math.sin(2 * Math.PI * (5 * p - tSec * 2.2)) +
      0.15 * Math.sin(2 * Math.PI * (11 * p + tSec * 3.1))) * (0.35 + pulse * 0.65);
  }
  return { bands: smoothBands, wave: waveFloat, bass: Math.max(0, Math.min(1, bass)) };
}

function getLevels(tSec) {
  const playing = !els.audio.paused && !els.audio.ended;
  if (analyser && freqData && !graphBroken) {
    analyser.getByteFrequencyData(freqData);
    analyser.getByteTimeDomainData(timeData);
    let maxVal = 0;
    for (let i = 0; i < freqData.length; i += 1) if (freqData[i] > maxVal) maxVal = freqData[i];
    if (playing && maxVal === 0) {
      silentFrames += 1;
      if (silentFrames > 80) {
        silentFrames = 0;
        replaceAudioElementFallback();
        return syntheticLevels(tSec, playing);
      }
    } else {
      silentFrames = 0;
    }
    const amp = playing ? 1 : 0.03;
    let bass = 0;
    const bins = freqData.length;
    for (let i = 0; i < BANDS; i += 1) {
      const idx = Math.min(bins - 1, Math.floor(Math.pow(i / BANDS, 1.6) * bins * 0.72));
      const v = (freqData[idx] / 255) * amp;
      smoothBands[i] += (v - smoothBands[i]) * (v > smoothBands[i] ? 0.65 : 0.22);
      if (i < 6) bass += smoothBands[i];
    }
    for (let i = 0; i < waveFloat.length; i += 1) {
      waveFloat[i] = (timeData[Math.floor((i / waveFloat.length) * timeData.length)] - 128) / 128;
    }
    return { bands: smoothBands, wave: waveFloat, bass: Math.min(1, (bass / 6) * 1.5) };
  }
  return syntheticLevels(tSec, playing);
}

/* ---------------- Canvas drawing: visualizer, waveform, particles ---------------- */

function fitCanvas(canvas) {
  const dpr = Math.min(1.75, window.devicePixelRatio || 1);
  const w = canvas.clientWidth;
  const h = canvas.clientHeight;
  if (!w || !h) return null;
  const bw = Math.round(w * dpr);
  const bh = Math.round(h * dpr);
  if (canvas.width !== bw || canvas.height !== bh) {
    canvas.width = bw;
    canvas.height = bh;
  }
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w, h };
}

function barPath(ctx, x, y, w, h) {
  const r = Math.min(w / 2, 6);
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(x, y, w, h, [r, r, 0, 0]);
  else ctx.rect(x, y, w, h);
}

function drawVizMode(mode, ctx, w, h, bands, wave, bass, tMs) {
  const glow = state.settings.glow;
  const t = tMs / 1000;
  if (mode === "wave") {
    const grad = ctx.createLinearGradient(0, 0, w, 0);
    grad.addColorStop(0, cssColors.accent2);
    grad.addColorStop(1, cssColors.accent);
    ctx.beginPath();
    for (let px = 0; px <= w; px += 2) {
      const idx = Math.floor((px / w) * (wave.length - 1));
      const y = h * 0.62 + wave[idx] * h * 0.3;
      if (px === 0) ctx.moveTo(px, y);
      else ctx.lineTo(px, y);
    }
    ctx.strokeStyle = grad;
    ctx.lineWidth = 2.6;
    ctx.shadowColor = cssColors.accent;
    ctx.shadowBlur = 16 * glow;
    ctx.stroke();
    ctx.shadowBlur = 0;
    return;
  }
  if (mode === "circular" || mode === "orb" || mode === "geometry") {
    const cx = w * 0.76;
    const cy = h * 0.52;
    if (mode === "circular") {
      const R = Math.min(w, h) * 0.2 * (1 + bass * 0.12);
      const spokes = 64;
      ctx.lineCap = "round";
      for (let i = 0; i < spokes; i += 1) {
        const ang = (i / spokes) * Math.PI * 2 + t * 0.12;
        const v = bands[i % BANDS];
        const r2 = R + 4 + v * R * 1.1;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * R, cy + Math.sin(ang) * R);
        ctx.lineTo(cx + Math.cos(ang) * r2, cy + Math.sin(ang) * r2);
        ctx.strokeStyle = i % 3 === 0 ? cssColors.accent2 : cssColors.accent;
        ctx.globalAlpha = 0.35 + v * 0.65;
        ctx.lineWidth = 2.4;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, R);
      core.addColorStop(0, "rgba(255,255,255,0.85)");
      core.addColorStop(0.45, cssColors.accent);
      core.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(cx, cy, R, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = cssColors.accent2;
      ctx.globalAlpha = 0.55;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 1.06, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
      return;
    }
    if (mode === "orb") {
      const baseR = Math.min(w, h) * 0.15;
      for (let k = 0; k < 3; k += 1) {
        const p = (t * 0.35 + k / 3) % 1;
        ctx.beginPath();
        ctx.arc(cx, cy, baseR * (1 + p * 2.3), 0, Math.PI * 2);
        ctx.strokeStyle = cssColors.accent2;
        ctx.globalAlpha = (1 - p) * 0.5;
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
      const coreR = baseR * (0.85 + bass * 0.55);
      const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, coreR * 1.6);
      core.addColorStop(0, "rgba(255,255,255,0.95)");
      core.addColorStop(0.35, cssColors.accent);
      core.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.arc(cx, cy, coreR * 1.6, 0, Math.PI * 2);
      ctx.fill();
      for (let i = 0; i < 18; i += 1) {
        const ang = t * (0.7 + i * 0.02) + i * 2.4;
        const rr = baseR * (1.55 + 0.3 * Math.sin(t * 1.3 + i));
        ctx.beginPath();
        ctx.arc(cx + Math.cos(ang) * rr, cy + Math.sin(ang) * rr, 2 + (i % 3), 0, Math.PI * 2);
        ctx.fillStyle = cssColors.accent;
        ctx.globalAlpha = 0.75;
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      return;
    }
    const R = Math.min(w, h) * 0.3 * (1 + bass * 0.18);
    const rot = t * 0.15;
    const star = (radius, offset, style, alpha, width) => {
      ctx.beginPath();
      for (let i = 0; i < 16; i += 1) {
        const ang = rot + offset + (i / 16) * Math.PI * 2;
        const rr = i % 2 === 0 ? radius : radius * 0.58;
        const x = cx + Math.cos(ang) * rr;
        const y = cy + Math.sin(ang) * rr;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.strokeStyle = style;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = width;
      ctx.shadowColor = cssColors.accent;
      ctx.shadowBlur = 14 * glow;
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.globalAlpha = 1;
    };
    star(R, 0, cssColors.accent, 0.9, 2.2);
    star(R * 0.72, Math.PI / 16, cssColors.accent2, 0.65, 1.6);
    ctx.beginPath();
    ctx.arc(cx, cy, 4 + bass * 12, 0, Math.PI * 2);
    ctx.fillStyle = cssColors.accent;
    ctx.fill();
    return;
  }
  const mirror = mode === "mirror";
  const baseY = mirror ? h * 0.62 : h;
  const maxH = mirror ? h * 0.36 : h * 0.78;
  const gap = Math.max(1.5, w * 0.004);
  const barW = Math.max(2, w / BANDS - gap);
  const grad = ctx.createLinearGradient(0, baseY - maxH, 0, baseY);
  grad.addColorStop(0, cssColors.accent2);
  grad.addColorStop(1, cssColors.accent);
  ctx.fillStyle = grad;
  for (let i = 0; i < BANDS; i += 1) {
    const bh = Math.max(2, bands[i] * maxH);
    const x = i * (barW + gap);
    if (mirror) {
      barPath(ctx, x, baseY - bh, barW, bh);
      ctx.fill();
      ctx.globalAlpha = 0.35;
      barPath(ctx, x, baseY, barW, bh * 0.7);
      ctx.fill();
      ctx.globalAlpha = 1;
    } else {
      barPath(ctx, x, baseY - bh, barW, bh);
      ctx.fill();
    }
  }
}

function drawWaveform() {
  const f = fitCanvas(els.waveCanvas);
  if (!f) return;
  const { ctx, w, h } = f;
  ctx.clearRect(0, 0, w, h);
  const bars = state.waveBars;
  const d = els.audio.duration;
  const prog = Number.isFinite(d) && d > 0 ? els.audio.currentTime / d : 0;
  const n = bars.length;
  const bw = w / n;
  const grad = ctx.createLinearGradient(0, 0, w, 0);
  grad.addColorStop(0, cssColors.accent2);
  grad.addColorStop(1, cssColors.accent);
  for (let i = 0; i < n; i += 1) {
    const bh = Math.max(2, bars[i] * (h - 6));
    const x = i * bw + bw * 0.22;
    const y = (h - bh) / 2;
    const played = i / n <= prog;
    ctx.fillStyle = played ? grad : cssColors.accent;
    ctx.globalAlpha = played ? 1 : 0.38;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, Math.max(1.4, bw * 0.56), bh, 2);
    else ctx.rect(x, y, Math.max(1.4, bw * 0.56), bh);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

let particles = [];
function rebuildParticles(w, h) {
  const count = state.settings.particles ? state.settings.density : 0;
  particles = [];
  for (let i = 0; i < count; i += 1) {
    particles.push({
      x: Math.random() * w,
      y: Math.random() * h,
      r: 0.6 + Math.random() * 2.1,
      speed: 0.12 + Math.random() * 0.5,
      drift: 0.2 + Math.random() * 0.7,
      phase: Math.random() * Math.PI * 2,
      second: Math.random() > 0.65,
    });
  }
}

let frameNo = 0;
function frame(ts) {
  requestAnimationFrame(frame);
  frameNo += 1;
  const tSec = ts / 1000;
  handleCrossfadeFrame();
  const { bands, wave, bass } = getLevels(tSec);

  const p = fitCanvas(els.particlesCanvas);
  if (p) {
    const { ctx, w, h } = p;
    ctx.clearRect(0, 0, w, h);
    if (particles.length !== (state.settings.particles ? state.settings.density : 0)) {
      rebuildParticles(w, h);
    }
    for (const pt of particles) {
      pt.y -= pt.speed * (0.6 + bass * 1.4);
      pt.x += Math.sin(ts * 0.0004 + pt.phase) * pt.drift * 0.3;
      if (pt.y < -4) { pt.y = h + 4; pt.x = Math.random() * w; }
      if (pt.x < -4) pt.x = w + 4;
      if (pt.x > w + 4) pt.x = -4;
      const tw = 0.5 + 0.5 * Math.sin(ts * 0.001 + pt.phase);
      ctx.globalAlpha = (0.1 + tw * 0.5) * (0.65 + bass * 0.6);
      ctx.fillStyle = pt.second ? cssColors.accent2 : cssColors.accent;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r * (0.8 + bass * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  const v = fitCanvas(els.vizCanvas);
  if (v) {
    const { ctx, w, h } = v;
    ctx.clearRect(0, 0, w, h);
    drawVizMode(state.settings.viz, ctx, w, h, bands, wave, bass, ts);
  }

  drawWaveform();
  syncLyrics();

  if ((frameNo & 1) === 0) {
    document.body.style.setProperty("--bass", bass.toFixed(3));
  }
}

/* ---------------- Lyrics ---------------- */

function parseLyrics(text) {
  if (!text || !text.trim()) return [];
  const lines = [];
  for (const raw of text.split(/\r?\n/)) {
    const m = raw.match(/\[(\d{1,2}):(\d{2}(?:\.\d{1,3})?)\]/);
    let time = null;
    let txt = raw;
    if (m) {
      time = Number(m[1]) * 60 + Number(m[2]);
      txt = raw.replace(/(\[\d{1,2}:\d{2}(?:\.\d{1,3})?\]\s*)+/g, "").trim();
    }
    if (txt) lines.push({ time, text: txt });
  }
  return lines;
}

function seekToLyricLine(i) {
  const line = state.lyricLines[i];
  if (!line) return;
  const d = els.audio.duration;
  if (line.time != null) {
    els.audio.currentTime = line.time;
  } else if (Number.isFinite(d) && d > 0 && state.lyricLines.length) {
    els.audio.currentTime = d * (i / state.lyricLines.length);
  }
}

function renderLyrics() {
  const track = currentTrack();
  const lines = track ? parseLyrics(track.lyrics || "") : [];
  state.lyricLines = lines;
  state.lyricIdx = -1;
  for (const container of [els.lyricsLines, els.theatreLyricsLines]) {
    container.innerHTML = "";
    if (!lines.length) {
      const d = document.createElement("div");
      d.className = "lyrics-empty";
      d.textContent = track
        ? "No lyrics found for this track. Add embedded lyrics tags, or place a matching .lrc file next to the audio file."
        : "Play a track to see its lyrics.";
      container.appendChild(d);
      continue;
    }
    lines.forEach((ln, i) => {
      const d = document.createElement("div");
      d.className = "lyric-line";
      d.dataset.i = String(i);
      d.textContent = ln.text;
      d.addEventListener("click", () => seekToLyricLine(i));
      container.appendChild(d);
    });
  }
  syncLyrics(true);
}

function syncLyrics(force = false) {
  const lines = state.lyricLines;
  if (!lines.length) return;
  const t = els.audio.currentTime;
  let idx = 0;
  const timed = lines.some((l) => l.time != null);
  if (timed) {
    for (let i = 0; i < lines.length; i += 1) {
      if (lines[i].time != null && lines[i].time <= t) idx = i;
    }
  } else {
    const d = els.audio.duration;
    idx = Number.isFinite(d) && d > 0
      ? Math.min(lines.length - 1, Math.floor((t / d) * lines.length))
      : 0;
  }
  if (!force && idx === state.lyricIdx) return;
  state.lyricIdx = idx;
  document.querySelectorAll(".lyric-line").forEach((el) => {
    el.classList.toggle("is-active", Number(el.dataset.i) === idx);
  });
  const active = els.lyricsLines.querySelector(`[data-i="${idx}"]`);
  if (active) active.scrollIntoView({ block: "center", behavior: "smooth" });
  const activeT = els.theatreLyricsLines.querySelector(`[data-i="${idx}"]`);
  if (activeT) activeT.scrollIntoView({ block: "center", behavior: "smooth" });
}

function toggleLyrics() {
  const on = document.body.classList.toggle("lyrics-open");
  els.stageLyricsBtn.setAttribute("aria-pressed", on ? "true" : "false");
  if (on && !document.body.classList.contains("theatre")) {
    setPanelOpen(true);
    setPanelTab("lyrics");
  }
  if (on) syncLyrics(true);
}

/* ---------------- Settings UI ---------------- */

function themeById(id) {
  return THEMES.find((t) => t.id === id) || THEMES[0];
}

function vizName(id) {
  const found = VIZ_MODES.find((v) => v.id === id);
  return found ? found.name : "Spectrum";
}

function applySettings(persist = true) {
  const th = themeById(state.settings.theme);
  document.body.dataset.theme = th.id;
  document.body.style.setProperty("--accent", state.settings.accent);
  document.body.style.setProperty("--accent2", th.accent2);
  document.body.style.setProperty("--glow", String(state.settings.glow));
  cssColors = { accent: state.settings.accent, accent2: th.accent2 };
  els.metaViz.textContent = `${vizName(state.settings.viz)} visualizer`;
  els.glowRange.value = String(state.settings.glow);
  els.particlesToggle.checked = state.settings.particles;
  els.densityRange.value = String(state.settings.density);

  document.body.classList.toggle("panel-closed", !state.settings.panelOpen);
  els.panelBtn.setAttribute("aria-pressed", state.settings.panelOpen ? "true" : "false");
  setPanelTab(state.settings.panelTab || "queue", false);

  document.querySelectorAll(".theme-card").forEach((el) => {
    el.classList.toggle("is-selected", el.dataset.theme === th.id);
  });
  document.querySelectorAll(".theme-dot").forEach((el) => {
    el.classList.toggle("is-selected", el.dataset.theme === th.id);
  });
  document.querySelectorAll(".accent-swatch").forEach((el) => {
    el.classList.toggle("is-selected", el.dataset.accent === state.settings.accent);
  });
  document.querySelectorAll(".viz-card").forEach((el) => {
    el.classList.toggle("is-selected", el.dataset.viz === state.settings.viz);
  });

  const track = currentTrack();
  if (track) {
    const gradient = gradientFor(track);
    els.artwork.style.background = gradient;
    els.thumb.style.background = gradient;
  }
  if (persist) save();
}

function setTheme(id) {
  const th = themeById(id);
  state.settings.theme = th.id;
  state.settings.accent = th.accent;
  applySettings();
}

function cycleViz() {
  const idx = VIZ_MODES.findIndex((v) => v.id === state.settings.viz);
  const nextMode = VIZ_MODES[(idx + 1) % VIZ_MODES.length];
  state.settings.viz = nextMode.id;
  applySettings();
  showToast(`Visualizer: ${nextMode.name}`);
}

function cycleTheme() {
  const idx = THEMES.findIndex((t) => t.id === state.settings.theme);
  const nextTheme = THEMES[(idx + 1) % THEMES.length];
  setTheme(nextTheme.id);
  showToast(`Theme: ${nextTheme.name}`);
}

function buildSettingsUI() {
  const themeFrag = document.createDocumentFragment();
  for (const th of THEMES) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "theme-card";
    btn.dataset.theme = th.id;
    btn.innerHTML =
      `<span class="theme-swatch" style="background: linear-gradient(135deg, ${th.accent}, ${th.accent2})"></span>` +
      `<span class="theme-name">${th.name}</span><span class="theme-sub">${th.sub}</span>`;
    btn.addEventListener("click", () => setTheme(th.id));
    themeFrag.appendChild(btn);
  }
  els.themeCards.replaceChildren(themeFrag);

  const accentFrag = document.createDocumentFragment();
  for (const color of ACCENTS) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "accent-swatch";
    btn.dataset.accent = color;
    btn.style.background = color;
    btn.title = `Accent ${color}`;
    btn.setAttribute("aria-label", `Accent color ${color}`);
    btn.addEventListener("click", () => {
      state.settings.accent = color;
      applySettings();
    });
    accentFrag.appendChild(btn);
  }
  els.accentSwatches.replaceChildren(accentFrag);

  const vizFrag = document.createDocumentFragment();
  for (const viz of VIZ_MODES) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "viz-card";
    btn.dataset.viz = viz.id;
    btn.innerHTML =
      `<span class="viz-preview" data-preview="${viz.id}"></span>` +
      `<span class="viz-name">${viz.name}</span><span class="viz-desc">${viz.desc}</span>`;
    btn.addEventListener("click", () => {
      state.settings.viz = viz.id;
      applySettings();
    });
    vizFrag.appendChild(btn);
  }
  els.vizOptions.replaceChildren(vizFrag);

  const dotFrag = document.createDocumentFragment();
  for (const th of THEMES) {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "theme-dot";
    btn.dataset.theme = th.id;
    btn.style.background = `linear-gradient(135deg, ${th.accent}, ${th.accent2})`;
    btn.title = `${th.name} theme`;
    btn.setAttribute("aria-label", `${th.name} theme`);
    btn.addEventListener("click", () => setTheme(th.id));
    dotFrag.appendChild(btn);
  }
  els.themeDots.replaceChildren(dotFrag);
}

function openSettings() {
  els.settingsPanel.hidden = false;
  els.settingsBackdrop.hidden = false;
}

function closeSettings() {
  els.settingsPanel.hidden = true;
  els.settingsBackdrop.hidden = true;
}

/* ---------------- Right panel: tabs, EQ, playback ---------------- */

function setPanelTab(tab, persist = true) {
  state.settings.panelTab = tab;
  document.querySelectorAll(".panel-tab").forEach((b) => {
    b.classList.toggle("is-active", b.dataset.tab === tab);
  });
  els.paneQueue.hidden = tab !== "queue";
  els.paneLyrics.hidden = tab !== "lyrics";
  els.paneEq.hidden = tab !== "eq";
  els.panePlayback.hidden = tab !== "playback";
  if (persist) save();
}

function setPanelOpen(open, persist = true) {
  state.settings.panelOpen = open;
  document.body.classList.toggle("panel-closed", !open);
  els.panelBtn.setAttribute("aria-pressed", open ? "true" : "false");
  if (persist) save();
}

function buildEqUI() {
  const presets = els.eqPresets;
  presets.innerHTML = "";
  for (const name of Object.keys(EQ_PRESETS)) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "preset-btn";
    b.dataset.preset = name;
    b.textContent = name;
    b.addEventListener("click", () => {
      state.eq.gains = EQ_PRESETS[name].slice();
      state.eq.preset = name;
      syncEqUI();
      applyEqToGraph();
      save();
    });
    presets.appendChild(b);
  }
  const wrap = els.eqSliders;
  wrap.innerHTML = "";
  EQ_BANDS.forEach((band, i) => {
    const row = document.createElement("div");
    row.className = "eq-row";
    const freq = document.createElement("span");
    freq.className = "eq-freq";
    freq.textContent = band.label;
    const input = document.createElement("input");
    input.type = "range";
    input.min = "-12";
    input.max = "12";
    input.step = "1";
    input.value = String(state.eq.gains[i] || 0);
    input.dataset.eqIndex = String(i);
    input.setAttribute("aria-label", `${band.label} equalizer band`);
    const val = document.createElement("span");
    val.className = "eq-val";
    val.dataset.eqVal = String(i);
    val.textContent = `${state.eq.gains[i] || 0} dB`;
    row.append(freq, input, val);
    wrap.appendChild(row);
  });
  wrap.addEventListener("input", (event) => {
    const input = event.target.closest("input[data-eq-index]");
    if (!input) return;
    const i = Number(input.dataset.eqIndex);
    state.eq.gains[i] = Number(input.value);
    state.eq.preset = "Custom";
    syncEqUI();
    applyEqToGraph();
    save();
  });
  syncEqUI();
}

function syncEqUI() {
  document.querySelectorAll(".preset-btn").forEach((b) => {
    b.classList.toggle("is-selected", b.dataset.preset === state.eq.preset);
  });
  document.querySelectorAll("input[data-eq-index]").forEach((inp) => {
    const i = Number(inp.dataset.eqIndex);
    const g = state.eq.gains[i] || 0;
    inp.value = String(g);
    inp.style.setProperty("--fill", `${((g + 12) / 24) * 100}%`);
    const val = els.eqSliders.querySelector(`[data-eq-val="${i}"]`);
    if (val) val.textContent = `${g} dB`;
  });
}

function applyPlaybackUI() {
  els.crossfadeSelect.value = String(state.playback.crossfade);
  els.gaplessToggle.checked = state.playback.gapless;
  els.speedSelect.value = String(state.playback.speed);
  els.speedSelectBar.value = String(state.playback.speed);
  els.audio.playbackRate = state.playback.speed;
}

function setSpeed(v) {
  state.playback.speed = v;
  els.audio.playbackRate = v;
  els.speedSelect.value = String(v);
  els.speedSelectBar.value = String(v);
  save();
}

async function toggleMini() {
  const on = document.body.classList.toggle("compact");
  els.miniBtn.setAttribute("aria-pressed", on ? "true" : "false");
  try {
    const tauri = window.__TAURI__;
    const win = tauri && tauri.window && tauri.window.getCurrentWindow
      ? tauri.window.getCurrentWindow()
      : null;
    if (win && tauri.window.LogicalSize) {
      await win.setSize(new tauri.window.LogicalSize(on ? 460 : 1180, on ? 200 : 780));
    }
  } catch {
    // Window sizing is best-effort; the CSS compact mode still applies.
  }
}

/* ---------------- Context menu ---------------- */

function closeContextMenu() {
  els.contextMenu.hidden = true;
  els.contextMenu.innerHTML = "";
}

function openContextMenu(x, y, trackId) {
  const track = trackById(trackId);
  if (!track) return;
  const menu = els.contextMenu;
  menu.innerHTML = "";
  const addItem = (label, fn, opts = {}) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "ctx-item" + (opts.danger ? " danger" : "");
    b.textContent = label;
    b.setAttribute("role", "menuitem");
    b.addEventListener("click", () => {
      closeContextMenu();
      fn();
    });
    menu.appendChild(b);
  };
  const addSep = () => {
    const s = document.createElement("div");
    s.className = "ctx-sep";
    menu.appendChild(s);
  };
  const addHead = (label) => {
    const s = document.createElement("div");
    s.className = "ctx-head";
    s.textContent = label;
    menu.appendChild(s);
  };

  addItem("▶  Play", () => playRowClick(trackId));
  addItem("Play next", () => insertPlayNext(trackId));
  addSep();
  addItem(
    state.favorites.has(trackId) ? "♥  Remove from favorites" : "♡  Add to favorites",
    () => toggleFavorite(trackId),
  );
  if (state.playlists.length) {
    addSep();
    addHead("Add to playlist");
    for (const pl of state.playlists) {
      addItem(`＋  ${pl.name}`, () => {
        addToPlaylist(pl.id, trackId);
        showToast(`Added to “${pl.name}”.`);
      });
    }
  }
  addItem("New playlist…", () => openNewPlaylistForm(trackId));
  addSep();
  if (state.viewKind === "playlist") {
    addItem("Remove from this playlist", () => removeFromPlaylist(state.activePlaylistId, trackId), { danger: true });
  }
  addItem("Reveal in Explorer", async () => {
    try {
      await invoke("reveal_file", { path: track.path });
    } catch (error) {
      showToast(`Could not reveal the file: ${error}`, true);
    }
  });
  addItem("Copy file path", async () => {
    try {
      await navigator.clipboard.writeText(track.path);
      showToast("File path copied.");
    } catch {
      showToast("Copy failed.", true);
    }
  });

  menu.hidden = false;
  const mw = menu.offsetWidth || 260;
  const mh = menu.offsetHeight || 300;
  menu.style.left = `${Math.max(8, Math.min(x, window.innerWidth - mw - 8))}px`;
  menu.style.top = `${Math.max(8, Math.min(y, window.innerHeight - mh - 8))}px`;
}

/* ---------------- Events ---------------- */

function wireAudioEvents(el) {
  el.addEventListener("loadedmetadata", () => {
    els.totalTime.textContent = formatTime(el.duration);
    const track = currentTrack();
    if (track && el.duration > 0) {
      track.duration_secs = el.duration;
    }
    el.playbackRate = state.playback.speed;
    updateNowPlaying();
  });
  el.addEventListener("timeupdate", () => {
    if (state.seeking) return;
    const duration = el.duration;
    if (Number.isFinite(duration) && duration > 0) {
      els.seekBar.value = String(Math.round((el.currentTime / duration) * 1000));
    }
    els.currentTime.textContent = formatTime(el.currentTime);
  });
  el.addEventListener("play", () => {
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
    updateNowPlaying();
    render();
  });
  el.addEventListener("pause", () => { updateNowPlaying(); render(); save(); });
  el.addEventListener("ended", () => {
    if (state.crossfadeArmed) return;
    if (state.sleepMode === "track") {
      state.sleepMode = "off";
      els.sleepSelect.value = "off";
      showToast("Sleep timer: playback paused.");
      updateNowPlaying();
      return;
    }
    if (state.playback.gapless) {
      next(false);
    } else {
      window.setTimeout(() => next(false), 450);
    }
  });
  el.addEventListener("error", () => {
    if (!state.currentId) return;
    if (!graphBroken && audioCtx && el === els.audio) {
      replaceAudioElementFallback();
      return;
    }
    const track = currentTrack();
    showToast(
      track ? `Could not play "${track.title}" — its format may not be supported by WebView2.` : "Playback error.",
      true,
    );
  });
}

function wireEvents() {
  els.addFolderBtn.addEventListener("click", addFolder);
  els.emptyAddBtn.addEventListener("click", addFolder);
  els.emptyMusicBtn.addEventListener("click", useMusicFolder);
  els.rescanBtn.addEventListener("click", rescanAll);
  els.onlineBtn.addEventListener("click", async () => {
    try {
      await invoke("open_online");
    } catch (error) {
      showToast(`Could not open the Online Library: ${error}`, true);
    }
  });

  els.folderList.addEventListener("click", (event) => {
    const btn = event.target.closest("[data-remove-index]");
    if (!btn) return;
    const index = Number(btn.dataset.removeIndex);
    const removed = state.folders[index];
    if (!removed) return;
    state.folders.splice(index, 1);
    state.tracks = state.tracks.filter((t) => !t.path.startsWith(removed));
    state.queue = state.queue.filter((id) => trackById(id));
    if (state.currentId && !state.tracks.some((t) => t.id === state.currentId)) {
      state.currentId = null;
      els.audio.pause();
      els.audio.removeAttribute("src");
      renderLyrics();
    }
    render();
    updateNowPlaying();
    save();
    showToast(`Removed folder ${folderName(removed)}.`);
  });

  els.navHomeBtn.addEventListener("click", () => setView("home"));
  els.navLibraryBtn.addEventListener("click", () => setView("library"));
  els.navFavBtn.addEventListener("click", () => setView("favorites"));

  els.newPlaylistBtn.addEventListener("click", () => openNewPlaylistForm(null));
  els.newPlaylistCancelBtn.addEventListener("click", () => {
    els.newPlaylistForm.hidden = true;
    state.pendingPlaylistTrack = null;
  });
  els.newPlaylistForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const pl = createPlaylist(els.newPlaylistName.value, state.pendingPlaylistTrack);
    els.newPlaylistForm.hidden = true;
    state.pendingPlaylistTrack = null;
    render();
    showToast(`Playlist “${pl.name}” created.`);
    setView("playlist", pl.id);
  });

  els.deletePlaylistBtn.addEventListener("click", () => {
    if (state.activePlaylistId) deletePlaylist(state.activePlaylistId);
  });

  els.searchInput.addEventListener("input", () => {
    state.query = els.searchInput.value;
    if (state.viewKind === "home" && state.query.trim()) {
      state.viewKind = "library";
    }
    render();
  });

  els.sortSelect.addEventListener("change", () => {
    state.sortMode = els.sortSelect.value;
    render();
    save();
  });

  els.playBtn.addEventListener("click", togglePlay);
  els.stagePlayBtn.addEventListener("click", togglePlay);
  els.nextBtn.addEventListener("click", () => next(true));
  els.prevBtn.addEventListener("click", previous);
  els.shuffleBtn.addEventListener("click", () => {
    state.shuffle = !state.shuffle;
    applyShuffleUI();
    save();
  });
  els.repeatBtn.addEventListener("click", () => {
    state.repeat = state.repeat === "off" ? "all" : state.repeat === "all" ? "one" : "off";
    applyRepeatUI();
    save();
  });

  const toggleCurrentFav = () => {
    if (state.currentId) toggleFavorite(state.currentId);
    else showToast("Play a track first, then favorite it.");
  };
  els.favBtn.addEventListener("click", toggleCurrentFav);
  els.stageFavBtn.addEventListener("click", toggleCurrentFav);
  els.stageLyricsBtn.addEventListener("click", toggleLyrics);

  els.vizCycleBtn.addEventListener("click", cycleViz);
  els.vizCycleBtn2.addEventListener("click", cycleViz);
  els.themeCycleBtn.addEventListener("click", cycleTheme);
  els.miniBtn.addEventListener("click", toggleMini);
  els.miniBtnPane.addEventListener("click", toggleMini);

  els.theatreBtn.addEventListener("click", () => {
    const on = document.body.classList.toggle("theatre");
    els.theatreBtn.setAttribute("aria-pressed", on ? "true" : "false");
  });

  els.panelBtn.addEventListener("click", () => {
    setPanelOpen(!state.settings.panelOpen);
  });
  document.querySelectorAll(".panel-tab").forEach((btn) => {
    btn.addEventListener("click", () => setPanelTab(btn.dataset.tab));
  });
  els.clearQueueBtn.addEventListener("click", () => {
    state.queue = state.currentId ? [state.currentId] : [];
    renderQueue();
    save();
    showToast("Queue cleared.");
  });

  els.crossfadeSelect.addEventListener("change", () => {
    state.playback.crossfade = Number(els.crossfadeSelect.value);
    state.crossfadeArmed = false;
    state.crossfadeTargetId = null;
    save();
    showToast(state.playback.crossfade ? `Crossfade: ${state.playback.crossfade}s` : "Crossfade off");
  });
  els.gaplessToggle.addEventListener("change", () => {
    state.playback.gapless = els.gaplessToggle.checked;
    save();
  });
  els.speedSelect.addEventListener("change", () => setSpeed(Number(els.speedSelect.value)));
  els.speedSelectBar.addEventListener("change", () => setSpeed(Number(els.speedSelectBar.value)));

  els.settingsBtn.addEventListener("click", openSettings);
  els.openSettingsBtn.addEventListener("click", openSettings);
  els.closeSettingsBtn.addEventListener("click", closeSettings);
  els.settingsBackdrop.addEventListener("click", closeSettings);

  els.glowRange.addEventListener("input", () => {
    state.settings.glow = Number(els.glowRange.value);
    applySettings();
  });
  els.particlesToggle.addEventListener("change", () => {
    state.settings.particles = els.particlesToggle.checked;
    applySettings();
  });
  els.densityRange.addEventListener("input", () => {
    state.settings.density = Number(els.densityRange.value);
    applySettings();
  });

  els.seekBar.addEventListener("input", () => {
    state.seeking = true;
    const duration = els.audio.duration;
    if (Number.isFinite(duration) && duration > 0) {
      els.audio.currentTime = (Number(els.seekBar.value) / 1000) * duration;
      els.currentTime.textContent = formatTime(els.audio.currentTime);
    }
  });
  els.seekBar.addEventListener("change", () => { state.seeking = false; save(); });

  els.volumeBar.addEventListener("input", () => {
    state.volume = Number(els.volumeBar.value);
    state.muted = state.volume === 0;
    state.fadeInEndsAt = 0;
    state.crossfadeArmed = false;
    applyVolumeUI();
    save();
  });
  els.muteBtn.addEventListener("click", () => {
    state.muted = !state.muted;
    applyVolumeUI();
    save();
  });

  els.sleepSelect.addEventListener("change", () => {
    armSleepTimer();
    if (state.sleepMode === "track") showToast("Sleep timer: will pause after this track.");
    else if (state.sleepEndsAt) showToast(`Sleep timer set for ${state.sleepMode} minutes.`);
  });

  // Context menus (library rows + home cards)
  const onContext = (event) => {
    const holder = event.target.closest("[data-id]");
    if (!holder) return;
    event.preventDefault();
    openContextMenu(event.clientX, event.clientY, holder.dataset.id);
  };
  els.trackList.addEventListener("contextmenu", onContext);
  els.homeView.addEventListener("contextmenu", onContext);
  document.addEventListener("click", (event) => {
    if (!els.contextMenu.hidden && !event.target.closest("#contextMenu")) {
      closeContextMenu();
    }
  });
  els.trackList.addEventListener("scroll", closeContextMenu, { passive: true });
  window.addEventListener("resize", closeContextMenu);

  if ("mediaSession" in navigator) {
    const handlers = [
      ["play", () => { ensureAudioGraph(); els.audio.play().catch(() => {}); }],
      ["pause", () => els.audio.pause()],
      ["previoustrack", previous],
      ["nexttrack", () => next(true)],
      ["seekto", (event) => {
        if (event.seekTime !== undefined && Number.isFinite(event.seekTime)) {
          els.audio.currentTime = event.seekTime;
        }
      }],
    ];
    for (const [action, handler] of handlers) {
      try { navigator.mediaSession.setActionHandler(action, handler); } catch { /* unsupported */ }
    }
  }

  document.addEventListener("keydown", (event) => {
    const target = event.target;
    if (target instanceof HTMLElement && (
      target.tagName === "INPUT" || target.tagName === "SELECT" || target.tagName === "TEXTAREA" || target.isContentEditable
    )) return;
    if (event.code === "Space") {
      event.preventDefault();
      togglePlay();
    } else if (event.key === "ArrowRight") {
      els.audio.currentTime += 10;
    } else if (event.key === "ArrowLeft") {
      els.audio.currentTime = Math.max(0, els.audio.currentTime - 10);
    } else if (event.code === "KeyF") {
      if (state.currentId) toggleFavorite(state.currentId);
    } else if (event.code === "KeyT") {
      els.theatreBtn.click();
    } else if (event.code === "KeyL") {
      toggleLyrics();
    } else if (event.code === "KeyQ") {
      setPanelOpen(!state.settings.panelOpen);
    } else if (event.code === "KeyM") {
      toggleMini();
    } else if (event.key === "Escape") {
      closeContextMenu();
      closeSettings();
    }
  });

  window.addEventListener("beforeunload", save);
}

function wireDragDrop() {
  let depth = 0;
  window.addEventListener("dragenter", (event) => {
    event.preventDefault();
    depth += 1;
    els.dropOverlay.hidden = false;
  });
  window.addEventListener("dragover", (event) => {
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
  });
  window.addEventListener("dragleave", () => {
    depth = Math.max(0, depth - 1);
    if (depth === 0) els.dropOverlay.hidden = true;
  });
  window.addEventListener("drop", async (event) => {
    event.preventDefault();
    depth = 0;
    els.dropOverlay.hidden = true;
    const files = event.dataTransfer ? Array.from(event.dataTransfer.files) : [];
    const paths = files.map((f) => f.path).filter(Boolean);
    if (paths.length) await handleDroppedPaths(paths);
  });
  try {
    const listen = window.__TAURI__ && window.__TAURI__.event && window.__TAURI__.event.listen;
    if (listen) {
      listen("tauri://drag-drop", async (ev) => {
        const paths = (ev && ev.payload && ev.payload.paths) || [];
        if (paths.length) await handleDroppedPaths(paths);
      }).catch(() => {});
    }
  } catch {
    // HTML5 drop above still covers most cases.
  }
}

async function init() {
  const saved = loadSaved();
  if (DEMO_MODE) {
    state.folders = ["Demo Library"];
    state.tracks = seedDemoTracks();
    state.currentId = null;
    state.queue = [];
  }
  els.audio.volume = state.volume;
  els.sortSelect.value = state.sortMode;
  buildSettingsUI();
  buildEqUI();
  applySettings(false);
  applyPlaybackUI();
  applyShuffleUI();
  applyRepeatUI();
  applyVolumeUI();
  wireEvents();
  wireDragDrop();
  wireAudioEvents(els.audio);
  render();
  updateNowPlaying();
  renderLyrics();
  requestAnimationFrame(frame);

  if (state.currentId && state.tracks.some((t) => t.id === state.currentId)) {
    const track = currentTrack();
    els.audio.src = mediaUrl(track);
    const position = saved && Number.isFinite(saved.position) ? saved.position : 0;
    if (position > 0) {
      els.audio.addEventListener("loadedmetadata", () => {
        try { els.audio.currentTime = Math.min(position, els.audio.duration || position); } catch { /* ignore */ }
      }, { once: true });
    }
    updateNowPlaying();
    updateMediaSession();
    renderLyrics();
    render();
  }

  if (DEMO_MODE) {
    showToast("Browser preview — demo library with generated audio. Try Customize, EQ, theatre and mini-player!");
  } else if (!state.folders.length) {
    await useMusicFolder();
  } else {
    // Refresh tags/durations in the background; saved library stays visible.
    rescanAll();
  }
}

init().catch((error) => {
  showToast(`Player failed to start: ${error}`, true);
});
