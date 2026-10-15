import { expect, test } from "@playwright/test";

for (const mode of ["light", "dark"] as const) {
  test(`sign-in chrome uses the refreshed palette in ${mode} mode`, async ({ page }) => {
    await page.addInitScript((theme) => localStorage.setItem("nasheedlibrary-theme", theme), mode);
    await page.goto("/login");
    await expect(page.locator("html")).toHaveAttribute("data-theme", mode);
    for (const selector of [".header-search", ".theme-toggle"]) {
      const control = page.locator(selector);
      await expect(control).toHaveCSS("color", mode === "dark" ? "rgb(170, 184, 239)" : "rgb(83, 96, 168)");
      await expect(control).toHaveCSS("background-color", mode === "dark" ? "rgb(34, 43, 64)" : "rgb(233, 237, 248)");
      await expect(control).toHaveCSS("border-radius", "14px");
    }
    await expect(page.getByRole("button", { name: /^Sign in$/ })).toHaveCSS("background-color", "rgb(83, 96, 168)");
    await expect(page.locator(".header-cta")).toHaveCSS("background-color", "rgb(190, 235, 215)");
    await expect(page.locator("body")).toHaveCSS("background-color", mode === "dark" ? "rgb(16, 20, 31)" : "rgb(245, 247, 252)");
  });
}

test("home and sign-in fit a narrow mobile screen", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const route of ["/", "/login", "/register", "/search", "/about"]) {
    await page.goto(route);
    await expect(page.locator("main").first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy();
  }
});

test("temporary user/admin previews and their entry link are removed", async ({ page }) => {
  for (const route of ["/preview", "/preview/user", "/preview/admin"]) {
    const response = await page.goto(route);
    expect(response?.status()).toBe(404);
  }
  await page.goto("/");
  await expect(page.getByRole("link", { name: "UI previews · User / Admin" })).toHaveCount(0);
});
