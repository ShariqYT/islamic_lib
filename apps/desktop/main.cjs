"use strict";

/**
 * IslamicLib desktop shell (Electron).
 *
 * The window loads the deployed IslamicLib website directly, so the app
 * always shows the current site (catalogue, library, Qur'an, reminders)
 * with no bundled copy to keep in sync. Everything the website already
 * provides keeps working inside the app:
 *
 * * streaming playback with lock-screen / media-key controls
 *   (Media Session API — on Windows this surfaces in the system media
 *   overlay and hardware media keys),
 * * offline listening: recordings saved in the website's "Offline
 *   recordings" page live in this app's persistent Chromium profile
 *   (IndexedDB), so they survive restarts and updates,
 * * signed-in queue/history sync, themes and languages.
 *
 * The remote site gets no Node/Electron bridge: the window runs with
 * nodeIntegration off, contextIsolation on, and the sandbox enabled.
 * The only native behaviour layered on top is window management,
 * single-instance focus, and handing unrelated external links to the
 * system browser.
 *
 * The site address comes from `config.json` (written at build time from
 * the ISLAMICLIB_WEB_URL environment variable — see
 * scripts/write-config.cjs) and can be overridden at launch with the
 * same environment variable.
 */

const { app, BrowserWindow, shell } = require("electron");

const DEFAULT_WEB_URL = "https://islamiclib.example";

let WEB_URL = DEFAULT_WEB_URL;
try {
  const configured = require("./config.json").webUrl;
  if (typeof configured === "string" && configured.trim()) {
    WEB_URL = configured.trim();
  }
} catch {
  // config.json is generated before packaging; fall back to the default.
}
if (process.env.ISLAMICLIB_WEB_URL && process.env.ISLAMICLIB_WEB_URL.trim()) {
  WEB_URL = process.env.ISLAMICLIB_WEB_URL.trim();
}
WEB_URL = WEB_URL.replace(/\/+$/, "");

// Hosts that must be allowed to navigate inside the window so that
// "Sign in with Google / GitHub" (Auth.js OAuth) can complete and return
// to the site. Everything else off-site is handed to the system browser.
const AUTH_HOSTS = new Set(["accounts.google.com", "github.com"]);

function isAllowed(rawUrl) {
  try {
    const url = new URL(rawUrl);
    const siteHost = new URL(WEB_URL).hostname;
    return (
      url.hostname === siteHost ||
      url.hostname.endsWith(`.${siteHost}`) ||
      AUTH_HOSTS.has(url.hostname)
    );
  } catch {
    return false;
  }
}

function openExternally(rawUrl) {
  try {
    const url = new URL(rawUrl);
    if (url.protocol === "http:" || url.protocol === "https:") {
      void shell.openExternal(url.toString());
    }
  } catch {
    // Ignore malformed URLs from page content.
  }
}

function createWindow() {
  const window = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 360,
    minHeight: 520,
    title: "IslamicLib",
    backgroundColor: "#141b4d",
    autoHideMenuBar: true,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });

  window.webContents.setWindowOpenHandler(({ url }) => {
    openExternally(url);
    return { action: "deny" };
  });

  window.webContents.on("will-navigate", (event, url) => {
    if (!isAllowed(url)) {
      event.preventDefault();
      openExternally(url);
    }
  });

  void window.loadURL(WEB_URL);
  return window;
}

// Single instance: launching again focuses the existing window.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    const window = BrowserWindow.getAllWindows()[0];
    if (window) {
      if (window.isMinimized()) window.restore();
      window.focus();
    }
  });

  app.whenReady().then(() => {
    createWindow();
    app.on("activate", () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
  });
}
