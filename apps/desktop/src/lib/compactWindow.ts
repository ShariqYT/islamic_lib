import { LogicalSize, type PhysicalPosition, type PhysicalSize, type Window } from "@tauri-apps/api/window";

// Keep these in sync with the main window's tauri.conf.json constraints.
const MAIN_MIN = new LogicalSize(920, 640);
const COMPACT_MIN = new LogicalSize(350, 460);
const COMPACT_SIZE = new LogicalSize(390, 520);

export type SavedWindow = {
  size: PhysicalSize;
  position: PhysicalPosition;
  maximized: boolean;
  alwaysOnTop: boolean;
};

export async function restoreCompactWindow(win: Window, saved: SavedWindow): Promise<void> {
  await win.setAlwaysOnTop(saved.alwaysOnTop);
  await win.setMinSize(MAIN_MIN);
  // Move back first so physical dimensions are applied on the original monitor
  // even if the compact window was dragged across monitors with different DPI.
  await win.setPosition(saved.position);
  await win.setSize(saved.size);
  if (saved.maximized) await win.maximize();
}

export async function enterCompactWindow(win: Window): Promise<SavedWindow> {
  if (await win.isFullscreen()) throw new Error("Exit full screen before opening the compact player.");
  const maximized = await win.isMaximized();
  const alwaysOnTop = await win.isAlwaysOnTop();
  if (maximized) await win.unmaximize();
  let saved: SavedWindow;
  try {
    saved = { size: await win.innerSize(), position: await win.outerPosition(), maximized, alwaysOnTop };
  } catch (error) {
    if (maximized) await win.maximize();
    throw error;
  }
  try {
    await win.setMinSize(COMPACT_MIN);
    await win.setSize(COMPACT_SIZE);
    await win.setAlwaysOnTop(true);
    return saved;
  } catch (error) {
    try { await restoreCompactWindow(win, saved); } catch (restoreError) { console.error("Could not restore window after compact mode failed", restoreError); }
    throw error;
  }
}
