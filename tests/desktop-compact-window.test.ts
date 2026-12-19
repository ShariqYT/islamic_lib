import { describe, expect, it, vi } from "vitest";
import { PhysicalPosition, PhysicalSize, type Window } from "../apps/desktop/node_modules/@tauri-apps/api/window";
import { enterCompactWindow, restoreCompactWindow } from "../apps/desktop/src/lib/compactWindow";

function windowMock(maximized = false) {
  const win = {
    isFullscreen: vi.fn().mockResolvedValue(false),
    isMaximized: vi.fn().mockResolvedValue(maximized),
    isAlwaysOnTop: vi.fn().mockResolvedValue(false),
    unmaximize: vi.fn().mockResolvedValue(undefined),
    maximize: vi.fn().mockResolvedValue(undefined),
    innerSize: vi.fn().mockResolvedValue(new PhysicalSize(1200, 800)),
    outerPosition: vi.fn().mockResolvedValue(new PhysicalPosition(100, 60)),
    setMinSize: vi.fn().mockResolvedValue(undefined),
    setSize: vi.fn().mockResolvedValue(undefined),
    setPosition: vi.fn().mockResolvedValue(undefined),
    setAlwaysOnTop: vi.fn().mockResolvedValue(undefined),
  };
  return win;
}

describe("native compact player window", () => {
  it.each([false, true])("restores original bounds and maximized=%s", async (maximized) => {
    const win = windowMock(maximized);
    const saved = await enterCompactWindow(win as unknown as Window);
    expect(win.unmaximize).toHaveBeenCalledTimes(maximized ? 1 : 0);
    if (maximized) expect(win.unmaximize.mock.invocationCallOrder[0]).toBeLessThan(win.innerSize.mock.invocationCallOrder[0]);
    expect(win.setMinSize).toHaveBeenCalledWith(expect.objectContaining({ width: 350, height: 460 }));
    expect(win.setSize).toHaveBeenCalledWith(expect.objectContaining({ width: 390, height: 520 }));
    expect(win.setAlwaysOnTop).toHaveBeenCalledWith(true);
    await restoreCompactWindow(win as unknown as Window, saved);
    expect(win.setMinSize).toHaveBeenLastCalledWith(expect.objectContaining({ width: 920, height: 640 }));
    expect(win.setSize).toHaveBeenLastCalledWith(saved.size);
    expect(win.setPosition).toHaveBeenLastCalledWith(saved.position);
    expect(win.setPosition.mock.invocationCallOrder[0]).toBeLessThan(win.setSize.mock.invocationCallOrder[1]);
    expect(win.setAlwaysOnTop).toHaveBeenLastCalledWith(false);
    expect(win.maximize).toHaveBeenCalledTimes(maximized ? 1 : 0);
  });
  it("preserves an existing always-on-top setting", async () => {
    const win = windowMock();
    win.isAlwaysOnTop.mockResolvedValue(true);
    const saved = await enterCompactWindow(win as unknown as Window);
    await restoreCompactWindow(win as unknown as Window, saved);
    expect(win.setAlwaysOnTop).toHaveBeenLastCalledWith(true);
  });
  it("rolls back changes if compact mode cannot be entered", async () => {
    const win = windowMock(true);
    win.setAlwaysOnTop.mockRejectedValueOnce(new Error("failed"));
    await expect(enterCompactWindow(win as unknown as Window)).rejects.toThrow("failed");
    expect(win.setMinSize).toHaveBeenLastCalledWith(expect.objectContaining({ width: 920, height: 640 }));
    expect(win.setPosition).toHaveBeenCalled();
    expect(win.maximize).toHaveBeenCalled();
  });
  it("does not resize a fullscreen window", async () => {
    const win = windowMock();
    win.isFullscreen.mockResolvedValue(true);
    await expect(enterCompactWindow(win as unknown as Window)).rejects.toThrow("Exit full screen");
    expect(win.setSize).not.toHaveBeenCalled();
  });
});
