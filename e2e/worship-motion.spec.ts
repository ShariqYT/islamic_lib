import { test, expect } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("islamiclib-performance", "full"));
});

test("Prayer hero, new prayer cards and expanded movements use the shared GSAP engine", async ({ page }) => {
  await page.goto("/prayer-guide");
  await expect(page.locator(".worship-hero h1:visible")).toHaveAttribute("data-motion-ready", "true");
  await expect(page.locator(".worship-hero .motion-line").first()).toBeVisible();
  await expect.poll(() => page.locator(".prayer-hero-art").evaluate(el => getComputedStyle(el).opacity)).toBe("1");
  await page.getByRole("button", { name: /Fajr.*2 Fard/ }).click();
  const guide = page.locator('.prayer-block-card[href="/prayer-guide/fajr/fard"]');
  await expect(guide).toHaveAttribute("data-motion-ready", "true");
  await guide.click();
  await expect(page.locator("main.worship-page[data-hydrated]:visible")).toHaveAttribute("data-hydrated", "true");
  await page.getByRole("button", { name: "Expand all rak‘ahs" }).click();
  const movement = page.locator('.rakah-section').nth(1).locator('.rakah-movement').first();
  await movement.scrollIntoViewIfNeeded();
  await expect(movement).toHaveAttribute("data-motion-ready", "true");
  await expect.poll(() => movement.evaluate(el => getComputedStyle(el).opacity)).toBe("1");
});

test("Dua cards, show-more results and Hisn chapters reveal without horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/dua");
  await expect(page.locator(".dua-featured")).toHaveAttribute("data-motion-ready", "true");
  await page.getByRole("button", { name: /Show more duas/ }).click();
  const last = page.locator(".dua-grid > article").last();
  await last.scrollIntoViewIfNeeded();
  await expect(last).toHaveAttribute("data-motion-ready", "true");
  await expect.poll(() => last.evaluate(el => getComputedStyle(el).opacity)).toBe("1");
  await page.getByRole("button", { name: /Hisn al-Muslim · 132 chapters/ }).click();
  const chapter = page.locator(".hisn-chapters > .ui-disclosure").first();
  await chapter.scrollIntoViewIfNeeded();
  await expect(chapter).toHaveAttribute("data-motion-ready", "true");
  await expect.poll(() => chapter.evaluate(el => getComputedStyle(el).opacity)).toBe("1");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("reduced motion keeps Prayer and Dua visible without GSAP reveals", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const path of ["/prayer-guide", "/dua"]) {
    await page.goto(path);
    const main = page.locator("main.worship-page[data-hydrated]:visible");
    await expect(main).toHaveAttribute("data-hydrated", "true");
    await expect(page.locator("html")).toHaveAttribute("data-motion", "reduce");
    await expect(main.locator("[data-motion-ready]")).toHaveCount(0);
    await expect(main.locator("h1")).toBeVisible();
    expect(await main.locator("h1").evaluate(el => getComputedStyle(el).opacity)).toBe("1");
  }
});

test("remaining filters, search, checklist and audio controls have motion coverage", async ({ page }) => {
  for (const [path, selector] of [
    ["/dua", ".worship-search, .worship-filters button, .dua-card-footer, .worship-note"],
    ["/prayer-guide", ".prayer-voluntary-choices button, .prayer-checklist, .worship-faq .ui-disclosure-trigger"],
    ["/prayer-guide/asr/fard", ".prayer-tour-intro button, .prayer-tour-source, .rakah-mode button, .worship-back"],
  ]) {
    await page.goto(path);
    const main = page.locator("main.worship-page[data-hydrated]:visible");
    await expect(main).toHaveAttribute("data-hydrated", "true");
    await expect.poll(() => main.locator(selector).evaluateAll(elements => elements.length > 0 && elements.every(el => Boolean(el.closest("[data-motion-ready]"))))).toBe(true);
  }
  const start = page.getByRole("button", { name: "Play learning tour", exact: true });
  await start.focus();
  await expect.poll(() => start.evaluate(el => getComputedStyle(el).opacity)).toBe("1");
  await page.keyboard.press("Enter");
  await expect(page.locator(".prayer-tour-now")).toBeVisible();
  await expect.poll(() => page.locator(".prayer-tour-controls button").evaluateAll(elements => elements.length > 0 && elements.every(el => Boolean(el.closest("[data-motion-ready]"))))).toBe(true);
});
