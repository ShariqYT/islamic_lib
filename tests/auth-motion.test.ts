// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const navigation = vi.hoisted(() => ({ pathname: "/register", push: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => navigation.pathname,
  useRouter: () => ({ push: navigation.push }),
}));
import { AuthMotion } from "@/app/ui/auth-motion";

describe("account page transitions", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    navigation.pathname = "/register";
    navigation.push.mockReset();
    Object.defineProperty(window, "matchMedia", { configurable: true, value: () => ({ matches: false }) });
    (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  });
  afterEach(() => { vi.useRealTimers(); document.body.innerHTML = ""; });

  it("clears exit state on navigation and browser history changes", async () => {
    const host = document.createElement("div"); document.body.append(host);
    const root = createRoot(host);
    const render = () => root.render(createElement(AuthMotion, null, createElement("a", { href: "/login" }, "Sign in")));
    await act(async () => render());
    await act(async () => host.querySelector("a")!.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, button: 0 })));
    expect(host.querySelector(".auth-motion")!.getAttribute("data-exiting")).toBe("true");
    await act(async () => vi.advanceTimersByTime(220));
    expect(navigation.push).toHaveBeenCalledWith("/login");
    navigation.pathname = "/login";
    await act(async () => render());
    expect(host.querySelector(".auth-motion")!.hasAttribute("data-exiting")).toBe(false);
    navigation.pathname = "/register";
    await act(async () => render());
    expect(host.querySelector(".auth-motion")!.hasAttribute("data-exiting")).toBe(false);
    await act(async () => root.unmount());
  });
});
