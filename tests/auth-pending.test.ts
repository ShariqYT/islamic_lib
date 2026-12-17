// @vitest-environment jsdom
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { expect, it } from "vitest";
import { AuthPending } from "@/app/ui/auth-pending";

it("announces progress only while an account request is pending", async () => {
  (globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  const host = document.createElement("div");
  const root = createRoot(host);
  await act(async () => root.render(createElement(AuthPending, { pending: true, message: "Signing in…" })));
  expect(host.querySelector('[role="status"]')?.textContent).toContain("Signing in… Please wait.");
  expect(host.querySelector(".ui-spinner")).not.toBeNull();
  await act(async () => root.render(createElement(AuthPending, { pending: false, message: "Signing in…" })));
  expect(host.querySelector('[role="status"]')?.textContent).toBe("");
  await act(async () => root.unmount());
});
