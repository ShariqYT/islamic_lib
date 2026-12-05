"use strict";

/* IslamicLib Player — offline-first local nasheed player.
   The Rust shell provides: scan_folder, pick_folder,
   default_music_folder, open_online commands and the localmedia://
   streaming protocol. Library + appearance settings persist in
   localStorage. The visualizer uses the Web Audio API on the local
   stream (the protocol sends CORS headers); if analysis is not
   possible it falls back to a beat-matched synthetic visualizer so
   playback is never affected. */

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

const els = {
  audio: document.getElementById("audio"),
  trackList: document.getElementById("trackList"),
  libraryWrap: document.getElementById("libraryWrap"),
  emptyState: document.getElementById("emptyState"),
  noResults: document.getElementById("noResults"),
  librarySummary: document.getElementById("librarySummary"),
  libraryCount: document.getElementById("libraryCount"),
  favCount: document.getElementById("favCount"),
  folderList: document.getElementById("folderList"),
  noFolders: document.getElementById("noFolders"),
  themeDots: document.getElementById("themeDots"),
  searchInput: document.getElementById("searchInput"),
  sortSelect: document.getElementById("sortSelect"),
  addFolderBtn: document.getElementById("addFolderBtn"),
  rescanBtn: document.getElementById("rescanBtn"),
  onlineBtn: document.getElementById("onlineBtn"),
  emptyAddBtn: document.getElementById("emptyAddBtn"),
  emptyMusicBtn: document.getElementById("emptyMusicBtn"),
  theatreBtn: document.getElementById("theatreBtn"),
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
  viewLibraryBtn: document.getElementById("viewLibraryBtn"),
  viewFavBtn: document.getElementById("viewFavBtn"),
  vizCanvas: document.getElementById("vizCanvas"),
  particlesCanvas: document.getElementById("particlesCanvas"),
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
  toast: document.getElementById("toast"),
};

const state = {
  folders: [],
  tracks: [],
  query: "",
  view: "library", // "library" | "favorites"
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
  settings: {
    theme: "midnight",
    accent: "#6ea8ff",
    viz: "bars",
    glow: 1.2,
    particles: true,
    density: 90,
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

async function invoke(cmd, args) {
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
  return `localmedia://stream?path=${encodeURIComponent(track.path)}`;
}

function save() {
  const now = Date.now();
  if (now - state.lastSaveAt < 250) return;
  state.lastSaveAt = now;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({
      folders: state.folders,
      tracks: state.tracks,
      shuffle: state.shuffle,
      repeat: state.repeat,
      volume: state.volume,
      currentId: state.currentId,
      favorites: Array.from(state.favorites),
      sortMode: state.sortMode,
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
    if (data.settings && typeof data.settings === "object") {
      state.settings = { ...state.settings, ...data.settings };
      if (!THEMES.some((t) => t.id === state.settings.theme)) state.settings.theme = "midnight";
      if (!VIZ_MODES.some((v) => v.id === state.settings.viz)) state.settings.viz = "bars";
      state.settings.glow = Math.min(2.2, Math.max(0, Number(state.settings.glow) || 0));
      state.settings.density = Math.min(220, Math.max(0, Number(state.settings.density) || 0));
      state.settings.particles = state.settings.particles !== false;
    }
    return data;
  } catch {
    return null;
  }
}

function visibleTracks() {
  let list = state.tracks.slice();
  if (state.view === "favorites") list = list.filter((t) => state.favorites.has(t.id));
  const q = state.query.trim().toLowerCase();
  if (q) {
    list = list.filter((t) =>
      `${t.title} ${t.artist} ${t.album} ${t.path}`.toLowerCase().includes(q));
  }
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
  return list;
}

function currentTrack() {
  return state.tracks.find((t) => t.id === state.currentId) || null;
}

function folderName(path) {
  const parts = path.split(/[\\/]/).filter(Boolean);
  return parts.length ? parts[parts.length - 1] : path;
}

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

function render() {
  const list = visibleTracks();
  const hasLibrary = state.tracks.length > 0 || state.folders.length > 0;
  els.emptyState.hidden = hasLibrary;
  els.libraryWrap.hidden = !hasLibrary;
  const showNoResults = hasLibrary && list.length === 0;
  els.noResults.hidden = !showNoResults;
  if (showNoResults) {
    els.noResults.textContent = state.view === "favorites" && !state.query.trim()
      ? "No favorites yet — tap the heart on any track to add it here."
      : "No tracks match your search.";
  }

  const folderText = state.folders.length === 1 ? "1 folder" : `${state.folders.length} folders`;
  els.librarySummary.textContent = state.tracks.length
    ? `${state.tracks.length} tracks · ${folderText}`
    : "No folders yet";
  els.libraryCount.textContent = String(state.tracks.length);
  els.favCount.textContent = String(state.tracks.filter((t) => state.favorites.has(t.id)).length);
  els.viewLibraryBtn.classList.toggle("is-active", state.view === "library");
  els.viewFavBtn.classList.toggle("is-active", state.view === "favorites");

  renderFolders();

  const scrollTop = els.trackList.scrollTop;
  const fragment = document.createDocumentFragment();
  list.forEach((track, index) => {
    const li = document.createElement("li");
    li.className = "track-row" + (track.id === state.currentId ? " is-current" : "");
    if (track.id === state.currentId && !els.audio.paused) li.classList.add("is-playing");
    li.dataset.id = track.id;
    li.setAttribute("role", "button");
    li.setAttribute("tabindex", "0");
    li.setAttribute("aria-label", `${track.title} by ${track.artist}`);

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
    fav.className = "col-fav row-fav" + (state.favorites.has(track.id) ? " is-fav" : "");
    fav.textContent = state.favorites.has(track.id) ? "♥" : "♡";
    fav.title = state.favorites.has(track.id) ? "Remove from favorites" : "Add to favorites";
    fav.setAttribute("aria-label", fav.title);
    fav.addEventListener("click", (event) => {
      event.stopPropagation();
      toggleFavorite(track.id);
    });

    li.append(playCell, title, artist, album, dur, fav);
    li.addEventListener("click", () => playTrack(track.id, true));
    li.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        playTrack(track.id, true);
      }
    });
    fragment.appendChild(li);
  });
  els.trackList.replaceChildren(fragment);
  els.trackList.scrollTop = scrollTop;
}

function toggleFavorite(id) {
  if (state.favorites.has(id)) state.favorites.delete(id);
  else state.favorites.add(id);
  save();
  render();
  updateNowPlaying();
}

function gradientFor(track) {
  const hue = hueFor(`${track.title} ${track.artist}`);
  return `linear-gradient(150deg, hsl(${hue} 72% 46%), hsl(${(hue + 55) % 360} 78% 58%) 60%, ${state.settings.accent})`;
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
    els.metaDuration.hidden = true;
    els.metaFormat.hidden = true;
  }
  const isFav = track ? state.favorites.has(track.id) : false;
  els.favBtn.setAttribute("aria-pressed", isFav ? "true" : "false");
  els.stageFavBtn.setAttribute("aria-pressed", isFav ? "true" : "false");
  els.stageFavIcon.textContent = isFav ? "♥" : "♡";
  els.playIcon.hidden = playing;
  els.pauseIcon.hidden = !playing;
  els.stagePlayBtn.textContent = playing ? "Pause" : track ? "Play" : "Play";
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

function playTrack(id, forceRestart) {
  const track = state.tracks.find((t) => t.id === id);
  if (!track) return;
  if (id === state.currentId && !forceRestart) {
    togglePlay();
    return;
  }
  if (id === state.currentId && forceRestart && !els.audio.paused) {
    els.audio.currentTime = 0;
    return;
  }
  state.currentId = id;
  ensureAudioGraph();
  els.audio.src = mediaUrl(track);
  els.audio.play().catch(() => {
    showToast(`Could not play "${track.title}". The file format may not be supported by WebView2.`, true);
  });
  updateNowPlaying();
  updateMediaSession();
  render();
  const row = els.trackList.querySelector(`[data-id="${CSS.escape(id)}"]`);
  if (row) row.scrollIntoView({ block: "nearest" });
  save();
}

function togglePlay() {
  if (!state.currentId) {
    const list = visibleTracks();
    if (list.length) playTrack(list[0].id, false);
    return;
  }
  if (els.audio.paused) {
    ensureAudioGraph();
    els.audio.play().catch(() => showToast("Playback failed. The file format may not be supported.", true));
  } else {
    els.audio.pause();
  }
}

function stepIndex(delta) {
  const list = visibleTracks();
  if (!list.length) return null;
  const current = list.findIndex((t) => t.id === state.currentId);
  if (current === -1) return delta > 0 ? list[0] : list[list.length - 1];
  if (state.shuffle && list.length > 1) {
    let pick = current;
    while (pick === current) pick = Math.floor(Math.random() * list.length);
    return list[pick];
  }
  const next = current + delta;
  if (next < 0 || next >= list.length) {
    if (state.repeat === "all") return list[(next + list.length) % list.length];
    return null;
  }
  return list[next];
}

function next(manual) {
  if (state.repeat === "one" && !manual) {
    els.audio.currentTime = 0;
    els.audio.play().catch(() => {});
    return;
  }
  const track = stepIndex(1);
  if (track) {
    playTrack(track.id, false);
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
  const track = stepIndex(-1);
  if (track) playTrack(track.id, false);
}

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
  let total = 0;
  for (const folder of state.folders.slice()) {
    try {
      total += await scanFolderIntoLibrary(folder);
    } catch {
      // Folder may have moved; keep the saved entries and continue.
    }
  }
  render();
  save();
  showToast(`Library updated: ${state.tracks.length} tracks.`);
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
  els.audio.volume = state.muted ? 0 : state.volume;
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

/* ---------------- Audio graph + visualizer ---------------- */

let audioCtx = null;
let analyser = null;
let freqData = null;
let timeData = null;
let graphBroken = false;
let silentFrames = 0;
const smoothBands = new Float32Array(BANDS);
const waveFloat = new Float32Array(256);
let cssColors = { accent: "#6ea8ff", accent2: "#b18cff" };

function ensureAudioGraph() {
  if (audioCtx || graphBroken) {
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
    return;
  }
  try {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) {
      graphBroken = true;
      return;
    }
    audioCtx = new Ctx();
    const source = audioCtx.createMediaElementSource(els.audio);
    analyser = audioCtx.createAnalyser();
    analyser.fftSize = 512;
    analyser.smoothingTimeConstant = 0.82;
    source.connect(analyser);
    analyser.connect(audioCtx.destination);
    freqData = new Uint8Array(analyser.frequencyBinCount);
    timeData = new Uint8Array(analyser.fftSize);
    if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
  } catch {
    graphBroken = true;
    audioCtx = null;
    analyser = null;
  }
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
  old.pause();
  old.replaceWith(nu);
  els.audio = nu;
  wireAudioEvents(nu);
  analyser = null;
  if (audioCtx) {
    audioCtx.close().catch(() => {});
    audioCtx = null;
  }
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
  const amp = playing ? 1 : 0.22;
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
    const amp = playing ? 1 : 0.15;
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
    // geometry: rotating eight-point star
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
  // bars / mirror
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
  const { bands, wave, bass } = getLevels(tSec);

  const p = fitCanvas(els.particlesCanvas);
  if (p) {
    const { ctx, w, h } = p;
    ctx.clearRect(0, 0, w, h);
    if (particles.length !== (state.settings.particles ? state.settings.density : 0)) {
      rebuildParticles(w, h);
    }
    ctx.fillStyle = cssColors.accent;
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

  if ((frameNo & 1) === 0) {
    document.body.style.setProperty("--bass", bass.toFixed(3));
  }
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

/* ---------------- Events ---------------- */

function wireAudioEvents(el) {
  el.addEventListener("loadedmetadata", () => {
    els.totalTime.textContent = formatTime(el.duration);
    const track = currentTrack();
    if (track && el.duration > 0) {
      track.duration_secs = el.duration;
    }
    updateNowPlaying();
  });
  el.addEventListener("timeupdate", () => {
    if (state.seeking) return;
    const duration = el.duration;
    if (Number.isFinite(duration) && duration > 0) {
      els.seekBar.value = String(Math.round((el.currentTime / duration) * 1000));
      els.seekBar.style.setProperty("--fill", `${(el.currentTime / duration) * 100}%`);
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
    if (state.sleepMode === "track") {
      state.sleepMode = "off";
      els.sleepSelect.value = "off";
      showToast("Sleep timer: playback paused.");
      updateNowPlaying();
      return;
    }
    next(false);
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
    if (state.currentId && !state.tracks.some((t) => t.id === state.currentId)) {
      state.currentId = null;
      els.audio.pause();
      els.audio.removeAttribute("src");
    }
    render();
    updateNowPlaying();
    save();
    showToast(`Removed folder ${folderName(removed)}.`);
  });

  els.viewLibraryBtn.addEventListener("click", () => {
    state.view = "library";
    render();
  });
  els.viewFavBtn.addEventListener("click", () => {
    state.view = "favorites";
    render();
  });

  els.searchInput.addEventListener("input", () => {
    state.query = els.searchInput.value;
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

  els.vizCycleBtn.addEventListener("click", cycleViz);
  els.vizCycleBtn2.addEventListener("click", cycleViz);
  els.themeCycleBtn.addEventListener("click", cycleTheme);

  els.theatreBtn.addEventListener("click", () => {
    const on = document.body.classList.toggle("theatre");
    els.theatreBtn.setAttribute("aria-pressed", on ? "true" : "false");
  });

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
      els.seekBar.style.setProperty("--fill", `${Number(els.seekBar.value) / 10}%`);
    }
  });
  els.seekBar.addEventListener("change", () => { state.seeking = false; save(); });

  els.volumeBar.addEventListener("input", () => {
    state.volume = Number(els.volumeBar.value);
    state.muted = state.volume === 0;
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
    } else if (event.key === "Escape") {
      closeSettings();
    }
  });

  window.addEventListener("beforeunload", save);
}

async function init() {
  const saved = loadSaved();
  els.audio.volume = state.volume;
  els.sortSelect.value = state.sortMode;
  buildSettingsUI();
  applySettings(false);
  applyShuffleUI();
  applyRepeatUI();
  applyVolumeUI();
  wireEvents();
  wireAudioEvents(els.audio);
  render();
  updateNowPlaying();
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
    render();
  }

  if (!state.folders.length) {
    await useMusicFolder();
  } else {
    // Refresh tags/durations in the background; saved library stays visible.
    rescanAll();
  }
}

init().catch((error) => {
  showToast(`Player failed to start: ${error}`, true);
});
