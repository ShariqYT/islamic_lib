import { expect, test } from "@playwright/test";

test.describe("responsive website layout", () => {
  for (const width of [320, 768, 820, 1024]) {
    test(`uses mobile navigation and keeps download cards inside ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.addInitScript(() => localStorage.setItem("islamiclib-performance", "full"));
      await page.goto("/app");
      const menu = page.locator("button.nav-toggle");
      await expect(menu).toBeVisible();
      await page.waitForTimeout(1000); // Allow the client navigation controls to hydrate.
      await menu.click();
      await expect(menu).toHaveAttribute("aria-expanded", "true");
      await expect(page.locator(".mobile-nav-panel")).toBeVisible();
      await expect(page.locator(".mobile-nav-panel").getByRole("link", { name: /Prayer \/ Namaz/i })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(menu).toHaveAttribute("aria-expanded", "false");
      await expect(page.locator(".mobile-nav-panel")).toBeHidden();
      await expect(menu).toBeFocused();
      await menu.click();
      await expect(page.locator(".mobile-nav-panel")).toBeVisible();
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      for (const card of await page.locator(".app-release-card").all()) {
        const overflow = await card.evaluate((element) => element.scrollWidth - element.clientWidth);
        expect(overflow).toBeLessThanOrEqual(1);
      }
      await page.setViewportSize({ width: 1100, height: 900 });
      await expect(menu).toHaveAttribute("aria-expanded", "false");
      await expect(menu).toBeHidden();
    });
  }

  test("keeps the first-visit dialog title clear of its close button on a narrow screen", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 568 });
    const hydrationErrors: string[] = [];
    page.on("console", (message) => {
      if (message.type() === "error" && /hydrat/i.test(message.text())) hydrationErrors.push(message.text());
    });
    await page.goto("/app");
    const title = page.getByRole("heading", { name: "Choose your experience" });
    const close = page.getByRole("button", { name: "Use full effects and close" });
    await expect(title).toBeVisible();
    const titleBox = await title.boundingBox();
    const closeBox = await close.boundingBox();
    expect(titleBox).not.toBeNull();
    expect(closeBox).not.toBeNull();
    // The heading and close control must not overlap, even when the title wraps.
    const overlaps = titleBox!.x < closeBox!.x + closeBox!.width && titleBox!.x + titleBox!.width > closeBox!.x && titleBox!.y < closeBox!.y + closeBox!.height && titleBox!.y + titleBox!.height > closeBox!.y;
    expect(overlaps).toBe(false);
    await expect(page.locator(".performance-chooser-card")).toHaveCSS("overflow-y", "auto");
    expect(hydrationErrors).toEqual([]);
  });
});

test("app page keeps feature link icons beside their labels", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 900 });
  await page.addInitScript(() => localStorage.setItem("islamiclib-performance", "full"));
  await page.goto("/app");
  for (const link of await page.locator(".app-page-grid article > a").all()) {
    const alignment = await link.evaluate((element) => {
      const label = element.querySelector("span")!.getBoundingClientRect();
      const icon = element.querySelector("svg")!.getBoundingClientRect();
      return { centerDifference: Math.abs((label.y + label.height / 2) - (icon.y + icon.height / 2)), horizontalGap: icon.x - label.right };
    });
    expect(alignment.centerDifference).toBeLessThan(2);
    expect(alignment.horizontalGap).toBeGreaterThanOrEqual(0);
  }
  await expect(page.locator(".app-page-steps li > strong").first()).toHaveCSS("display", "inline");
});

test("desktop More opens on hover and remains keyboard accessible", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.addInitScript(() => localStorage.setItem("islamiclib-performance", "full"));
  await page.goto("/");
  const trigger = page.locator(".nav-more-trigger");
  const menu = page.locator(".public-nav-menu");
  await trigger.hover();
  await expect(menu).toBeVisible();
  await menu.hover();
  await expect(menu).toBeVisible();
  await page.mouse.move(0, 700);
  await expect(menu).toBeHidden();
  await trigger.focus();
  await page.keyboard.press("Enter");
  await expect(menu).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toBeHidden();
  await expect(trigger).toBeFocused();
});

test("footer links stay readable and inside the viewport at narrow and wide sizes", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("islamiclib-performance", "full"));
  for (const width of [320, 375, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/app");
    const footer = page.locator(".site-footer");
    await expect(footer.getByRole("link", { name: "Prayer / Namaz guide" })).toBeVisible();
    await expect(footer.getByRole("link", { name: "Feedback & corrections" })).toBeVisible();
    for (const link of await footer.locator("a").all()) {
      const box = await link.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.x).toBeGreaterThanOrEqual(0);
      expect(box!.x + box!.width).toBeLessThanOrEqual(width + 1);
    }
  }
});

test("homepage prioritizes discovery and keeps its sections within the viewport", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("islamiclib-performance", "full"));
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const browse = page.locator(".discovery-browse");
    const stats = page.locator("#website-statistics");
    await expect(browse).toBeVisible();
    await expect(stats).toBeVisible();
    expect((await browse.boundingBox())!.y).toBeLessThan((await stats.boundingBox())!.y);
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    for (const section of await page.locator(".discovery-home > section, .discovery-browse").all()) {
      const box = await section.boundingBox();
      if (box) {
        expect(box.x).toBeGreaterThanOrEqual(-1);
        expect(box.x + box.width).toBeLessThanOrEqual(width + 1);
      }
    }
  }
});

test("explore filters and catalog stay usable across screen sizes", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("islamiclib-performance", "full"));
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/explore");
    await expect(page.locator(".explore-intro h1")).toBeVisible();
    await expect(page.locator(".explore-filter-panel")).toBeVisible();
    await expect(page.locator(".explore-type-filter a").first()).toBeVisible();
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    for (const element of await page.locator(".explore-intro, .explore-filter-panel, .explore-results .tc").all()) {
      const box = await element.boundingBox();
      if (box) { expect(box.x).toBeGreaterThanOrEqual(-1); expect(box.x + box.width).toBeLessThanOrEqual(width + 1); }
    }
  }
});
