// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, describe, expect, it, vi } from "vitest";
const refresh = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
import { RefreshOnReturn } from "@/app/ui/refresh-on-return";
Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
afterEach(() => { vi.restoreAllMocks(); refresh.mockReset(); });
describe("refresh when returning to a tab", () => {
  it("refreshes once on return and never while the tab remains visible or hidden", async () => {
    let state: DocumentVisibilityState = "visible";
    vi.spyOn(document, "visibilityState", "get").mockImplementation(() => state);
    const listener = vi.fn(); window.addEventListener("islamiclib:return-visible", listener);
    const element = document.createElement("div"); document.body.appendChild(element);
    const root = createRoot(element);
    await act(async () => root.render(createElement(RefreshOnReturn)));
    document.dispatchEvent(new Event("visibilitychange"));
    state = "hidden"; document.dispatchEvent(new Event("visibilitychange"));
    expect(refresh).not.toHaveBeenCalled();
    state = "visible"; document.dispatchEvent(new Event("visibilitychange"));
    document.dispatchEvent(new Event("visibilitychange"));
    expect(refresh).toHaveBeenCalledOnce(); expect(listener).toHaveBeenCalledOnce();
    await act(async () => root.unmount()); element.remove();
    window.removeEventListener("islamiclib:return-visible", listener);
  });
});
