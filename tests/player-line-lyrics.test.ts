// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("@/app/ui/select", () => ({ SelectField: () => null }));
vi.mock("@/app/ui/google-translation-control", () => ({ GoogleTranslationControl: () => null }));
import { PlayerLyricsPanel } from "@/app/player/player-lyrics-panel";
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
let root: Root | undefined;
let element: HTMLElement;
afterEach(async () => { if (root) await act(async () => root?.unmount()); root = undefined; element?.remove(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
describe("line highlighting in player", () => {
  it.each(["floating", "embedded"] as const)("highlights original and translation together in %s view", async variant => {
    vi.stubGlobal("fetch", vi.fn(async () => ({ ok: true, json: async () => ({ lyrics: { language: "Arabic", translationLanguage: "English", lines: [{ startMs: 1000, text: "السطر الأول", translation: "First translation", wordStartMs: [1000, 1500] }, { startMs: 5000, text: "السطر الثاني", translation: "Second translation" }] } }) })));
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    Object.defineProperty(HTMLElement.prototype, "scrollTo", { configurable: true, value: vi.fn() });
    element = document.createElement("div"); document.body.appendChild(element); root = createRoot(element);
    const props = { slug: "test", positionSeconds: 1.5, onSeek: vi.fn(), variant };
    await act(async () => { root!.render(createElement(PlayerLyricsPanel, props)); await new Promise(resolve => setTimeout(resolve, 10)); });
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 10)); });
    let active = element.querySelector('li[aria-current="time"]');
    expect(active?.textContent).toContain("السطر الأول");
    expect(active?.textContent).toContain("First translation");
    expect(active?.querySelector("[data-word-state]")).toBeNull();
    await act(async () => { root!.render(createElement(PlayerLyricsPanel, { ...props, positionSeconds: 5.5 })); });
    active = element.querySelector('li[aria-current="time"]');
    expect(active?.textContent).toContain("السطر الثاني");
    expect(active?.textContent).toContain("Second translation");
  });
});
