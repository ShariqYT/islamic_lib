"use strict";

/* IslamicLib Player — offline-first local nasheed player.
   The Rust shell provides: scan_folder, pick_folder,
   default_music_folder, open_online commands and the localmedia://
   streaming protocol. Library + settings persist in localStorage. */

const STORAGE_KEY = "islamiclib-player-v1";

const els = {
  audio: document.getElementById("audio"),
  trackList: document.getElementById("trackList"),
  libraryWrap: document.getElementById("libraryWrap"),
  emptyState: document.getElementById("emptyState"),
  noResults: document.getElementById("noResults"),
  librarySummary: document.getElementById("librarySummary"),
  searchInput: document.getElementById("searchInput"),
  addFolderBtn: document.getElementById("addFolderBtn"),
  rescanBtn: document.getElementById("rescanBtn"),
  onlineBtn: document.getElementById("onlineBtn"),
  emptyAddBtn: document.getElementById("emptyAddBtn"),
  emptyMusicBtn: document.getElementById("emptyMusicBtn"),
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
  toast: document.getElementById("toast"),
};

const state = {
  folders: [],
  tracks: [],
  query: "",
  currentId: null,
  shuffle: false,
  repeat: "off", // "off" | "all" | "one"
  volume: 0.8,
  muted: false,
  sleepEndsAt: 0,
  sleepMode: "off",
  seeking: false,
  lastSaveAt: 0,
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

function hueFor(text) {
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) hash = (hash * 31 + text.charCodeAt(i)) | 0;
  return Math.abs(hash) % 360;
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
    return data;
  } catch {
    return null;
  }
}

function visibleTracks() {
  const q = state.query.trim().toLowerCase();
  const list = q
    ? state.tracks.filter((t) =>
        `${t.title} ${t.artist} ${t.album} ${t.path}`.toLowerCase().includes(q))
    : state.tracks.slice();
  list.sort((a, b) =>
    a.title.toLowerCase().localeCompare(b.title.toLowerCase()) ||
    a.artist.toLowerCase().localeCompare(b.artist.toLowerCase()) ||
    a.path.localeCompare(b.path));
  return list;
}

function currentTrack() {
  return state.tracks.find((t) => t.id === state.currentId) || null;
}

function render() {
  const list = visibleTracks();
  const hasLibrary = state.tracks.length > 0 || state.folders.length > 0;
  els.emptyState.hidden = hasLibrary;
  els.libraryWrap.hidden = !hasLibrary;
  els.noResults.hidden = !(hasLibrary && list.length === 0);

  const folderText = state.folders.length === 1 ? "1 folder" : `${state.folders.length} folders`;
  els.librarySummary.textContent = state.tracks.length
    ? `${state.tracks.length} tracks · ${folderText}`
    : "No folders yet";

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

    li.append(playCell, title, artist, album, dur);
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

function updateNowPlaying() {
  const track = currentTrack();
  if (track) {
    els.npTitle.textContent = track.title;
    els.npArtist.textContent = track.artist;
    const hue = hueFor(track.title + track.artist);
    els.thumb.style.background = `linear-gradient(135deg, hsl(${hue} 65% 45%), hsl(${(hue + 60) % 360} 70% 55%))`;
  } else {
    els.npTitle.textContent = "Nothing playing";
    els.npArtist.textContent = state.tracks.length
      ? "Pick a track to start listening offline"
      : "Add a folder to start listening offline";
    els.thumb.style.background = "";
  }
  const playing = !els.audio.paused && !els.audio.ended;
  els.playIcon.hidden = playing;
  els.pauseIcon.hidden = !playing;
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

  els.searchInput.addEventListener("input", () => {
    state.query = els.searchInput.value;
    render();
  });

  els.playBtn.addEventListener("click", togglePlay);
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

  els.audio.addEventListener("loadedmetadata", () => {
    els.totalTime.textContent = formatTime(els.audio.duration);
    const track = currentTrack();
    if (track && els.audio.duration > 0) {
      track.duration_secs = els.audio.duration;
    }
  });
  els.audio.addEventListener("timeupdate", () => {
    if (state.seeking) return;
    const duration = els.audio.duration;
    if (Number.isFinite(duration) && duration > 0) {
      els.seekBar.value = String(Math.round((els.audio.currentTime / duration) * 1000));
    }
    els.currentTime.textContent = formatTime(els.audio.currentTime);
  });
  els.audio.addEventListener("play", () => { updateNowPlaying(); render(); });
  els.audio.addEventListener("pause", () => { updateNowPlaying(); render(); save(); });
  els.audio.addEventListener("ended", () => {
    if (state.sleepMode === "track") {
      state.sleepMode = "off";
      els.sleepSelect.value = "off";
      showToast("Sleep timer: playback paused.");
      updateNowPlaying();
      return;
    }
    next(false);
  });
  els.audio.addEventListener("error", () => {
    if (!state.currentId) return;
    const track = currentTrack();
    showToast(
      track ? `Could not play "${track.title}" — its format may not be supported by WebView2.` : "Playback error.",
      true,
    );
  });

  if ("mediaSession" in navigator) {
    const handlers = [
      ["play", () => { els.audio.play().catch(() => {}); }],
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
    }
  });

  window.addEventListener("beforeunload", save);
}

async function init() {
  const saved = loadSaved();
  els.audio.volume = state.volume;
  applyShuffleUI();
  applyRepeatUI();
  applyVolumeUI();
  wireEvents();
  render();
  updateNowPlaying();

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
