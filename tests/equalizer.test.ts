// @vitest-environment jsdom
import { act, createElement, useRef } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useEqualizer } from "@/app/player/use-equalizer";
import { EQ_BANDS, EQ_FREQUENCIES, EQ_PRESETS, clampEqGain } from "@/lib/player/equalizer";

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
const created = vi.fn();
const nodes: Array<{ gain: { value: number }; frequency: { value: number }; Q: { value: number }; type: string; connect: ReturnType<typeof vi.fn>; disconnect: ReturnType<typeof vi.fn> }> = [];
class FakeAudioContext {
  state = "running";
  destination = {};
  resume = vi.fn().mockResolvedValue(undefined);
  close = vi.fn().mockResolvedValue(undefined);
  createMediaElementSource = created;
  createBiquadFilter() {
    const node = { gain: { value: 0 }, frequency: { value: 0 }, Q: { value: 0 }, type: "", connect: vi.fn(), disconnect: vi.fn() };
    nodes.push(node); return node;
  }
}
const preserve = vi.fn();
function Harness({ url }: { url: string }) {
  const ref = useRef<HTMLAudioElement>(null);
  const eq = useEqualizer(ref, url, preserve);
  return createElement("div", null,
    // React attaches the ref after commit; the test does not read it during render.
    // eslint-disable-next-line react-hooks/refs
    createElement("audio", { ref, key: eq.active ? "eq" : "direct" }),
    createElement("button", { onClick: () => void eq.enable() }, "Enable"),
    createElement("button", { onClick: eq.disable }, "Disable"),
    createElement("button", { onClick: () => eq.choosePreset("Vocal") }, "Vocal"),
    createElement("button", { onClick: () => eq.setBand(0, 20) }, "Custom"),
    createElement("output", null, `${eq.active}:${eq.preset}:${eq.bands.join(",")}:${eq.error}`),
  );
}
let element: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
beforeEach(() => {
  nodes.length = 0; created.mockReset().mockReturnValue({ connect: vi.fn(), disconnect: vi.fn() }); preserve.mockReset();
  vi.stubGlobal("AudioContext", FakeAudioContext);
  element = document.createElement("div"); document.body.appendChild(element); root = createRoot(element);
});
afterEach(async () => { await act(async () => root.unmount()); element.remove(); vi.unstubAllGlobals(); });
async function click(label: string) {
  const button = [...element.querySelectorAll("button")].find((item) => item.textContent === label)!;
  await act(async () => { button.click(); await Promise.resolve(); await Promise.resolve(); });
}

describe("five-band equalizer", () => {
  it("matches desktop curves and bounds custom gain", () => {
    expect(EQ_BANDS).toHaveLength(5); expect(EQ_FREQUENCIES).toEqual([60, 230, 910, 3600, 14000]);
    expect(EQ_PRESETS.find((preset) => preset.name === "Vocal")?.bands).toEqual([-2, 0, 3, 3, 1]);
    expect(clampEqGain(50)).toBe(12); expect(clampEqGain(-30)).toBe(-12);
  });
  it("does not capture the audio element if the remote host blocks CORS", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("blocked")));
    await act(async () => root.render(createElement(Harness, { url: "https://audio.example/stream" })));
    await click("Enable");
    expect(created).not.toHaveBeenCalled();
    expect(element.querySelector("output")?.textContent).toContain("Normal playback is unchanged");
  });
  it("restores direct playback if the browser cannot attach an audio graph", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("x", { status: 206 })));
    created.mockImplementation(() => { throw new Error("unavailable"); });
    await act(async () => root.render(createElement(Harness, { url: "https://audio.example/stream" })));
    await click("Enable");
    expect(element.querySelector("output")?.textContent).toContain("false:Flat");
    expect(element.querySelector("output")?.textContent).toContain("Normal playback has been restored");
  });
  it("connects five filters after a successful CORS check and supports presets and custom gain", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("x", { status: 206 })));
    await act(async () => root.render(createElement(Harness, { url: "https://audio.example/stream" })));
    await click("Enable");
    expect(created).toHaveBeenCalledOnce(); expect(nodes.map((node) => node.frequency.value)).toEqual([...EQ_FREQUENCIES]);
    await click("Vocal"); expect(nodes.map((node) => node.gain.value)).toEqual([-2, 0, 3, 3, 1]);
    await click("Custom"); expect(nodes[0].gain.value).toBe(12); expect(element.textContent).toContain("Custom");
    await click("Disable"); expect(element.querySelector("output")?.textContent).toContain("false:Custom");
  });
});
