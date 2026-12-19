import { describe, expect, it, vi } from "vitest";
import { recommendGraphicsProfile } from "../apps/desktop/src/lib/graphicsRecommendation";
import { createZenFullscreenController } from "../apps/desktop/src/lib/zenFullscreen";

describe("graphics profile recommendation", () => {
  it("selects conservatively and recognizes software renderers before GPU names", () => {
    expect(recommendGraphicsProfile(null)).toBe("balanced");
    expect(recommendGraphicsProfile("ANGLE (Intel, Intel UHD Graphics 620)")).toBe("balanced");
    expect(recommendGraphicsProfile("ANGLE (NVIDIA, NVIDIA GeForce RTX 3060)")).toBe("performance");
    expect(recommendGraphicsProfile("AMD Radeon RX 6700 XT")).toBe("performance");
    expect(recommendGraphicsProfile("ANGLE NVIDIA SwiftShader software rasterizer")).toBe("power-saver");
  });
});

describe("Zen fullscreen ownership", () => {
  const makeWindow = (initial: boolean) => {
    let fullscreen = initial;
    return { isFullscreen: vi.fn(async () => fullscreen), setFullscreen: vi.fn(async (value: boolean) => { fullscreen = value; }) };
  };
  it("enters fullscreen and restores a window that Zen changed", async () => {
    const win = makeWindow(false), after = vi.fn(async () => {}), error = vi.fn();
    const sync = createZenFullscreenController(win, after, error);
    await sync(true); await sync(false);
    expect(win.setFullscreen.mock.calls).toEqual([[true], [false]]);
    expect(after).toHaveBeenCalledTimes(2); expect(error).not.toHaveBeenCalled();
  });
  it("leaves pre-existing fullscreen alone", async () => {
    const win = makeWindow(true);
    const sync = createZenFullscreenController(win, vi.fn(async () => {}), vi.fn());
    await sync(true); await sync(false);
    expect(win.setFullscreen).not.toHaveBeenCalled();
  });
  it("serializes rapid transitions and recovers from rejection", async () => {
    const win = makeWindow(false), onError = vi.fn();
    const sync = createZenFullscreenController(win, vi.fn(async () => {}), onError);
    const a = sync(true), b = sync(false), c = sync(true); await Promise.all([a, b, c]);
    expect(win.setFullscreen.mock.calls).toEqual([[true], [false], [true]]);
    win.setFullscreen.mockRejectedValueOnce(new Error("OS denied"));
    await sync(false); expect(onError).toHaveBeenCalledOnce();
    await sync(false); expect(win.setFullscreen).toHaveBeenLastCalledWith(false);
  });
});
