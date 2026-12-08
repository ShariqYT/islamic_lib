/**
 * Window state — full screen (F12), maximize/restore, and OS backdrop.
 * Centralizes the DOM attributes that flip chrome/border treatments and the
 * Tauri round-trips for fullscreen + the DWM acrylic re-apply workaround.
 */
import { invoke } from "@tauri-apps/api/core";
import { getCurrentWindow } from "@tauri-apps/api/window";
import { isNativeDesktop } from "./adapters";

export interface WindowState {
  maximized: boolean;
  fullscreen: boolean;
}

const state: WindowState = { maximized: false, fullscreen: false };

function applyAttributes() {
  const root = document.documentElement;
  root.dataset.maximized = String(state.maximized);
  root.dataset.fullscreen = String(state.fullscreen);
}

/** The OS backdrop can silently stop painting across maximize/fullscreen
 *  transitions — re-apply it (no-op in the browser and on other platforms). */
export async function reapplyWindowEffects(): Promise<void> {
  if (!isNativeDesktop) return;
  try {
    const root = document.documentElement;
    await invoke("reapply_window_effects", {
      mode: root.dataset.mode ?? "dark",
      powerMode: root.dataset.power ?? "balanced",
      surfaceMaterial: root.dataset.material ?? "acrylic",
    });
  } catch (error) {
    console.warn("[IslamicLib] reapply_window_effects failed", error);
  }
}

/** Re-read maximize/fullscreen and stamp data-maximized/data-fullscreen. */
export async function refreshWindowState(): Promise<WindowState> {
  if (!isNativeDesktop) {
    applyAttributes();
    return state;
  }
  const current = getCurrentWindow();
  try {
    state.maximized = await current.isMaximized();
  } catch {
    state.maximized = false;
  }
  try {
    state.fullscreen = await current.isFullscreen();
  } catch {
    state.fullscreen = false;
  }
  applyAttributes();
  return { ...state };
}

export function currentWindowState(): WindowState {
  return { ...state };
}

/** F12 — toggle complete full screen (window covers the OS, taskbar included). */
export async function toggleFullscreen(): Promise<boolean> {
  if (!isNativeDesktop) return false;
  const current = getCurrentWindow();
  let next = false;
  try {
    next = !(await current.isFullscreen());
    await current.setFullscreen(next);
  } catch (error) {
    console.warn("[IslamicLib] setFullscreen failed", error);
    return state.fullscreen;
  }
  await refreshWindowState();
  // Wait for the resize to settle, then make sure the DWM backdrop is back.
  await reapplyWindowEffects();
  window.setTimeout(() => void reapplyWindowEffects(), 220);
  return next;
}

/** Used after maximize/restore transitions. */
export async function reapplyAfterResize(): Promise<void> {
  if (!isNativeDesktop) return;
  await reapplyWindowEffects();
  window.setTimeout(() => void reapplyWindowEffects(), 220);
}
