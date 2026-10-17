import { test, expect } from "@playwright/test";
import { silentRecording } from "./helpers/recording";
const track = { id: "111111111111111111111111", slug: "mobile-test", title: "A very long mobile nasheed title for alignment testing", primaryArtist: { name: "Test artist", slug: "test-artist" }, language: "Urdu", durationSeconds: 90, artworkUrl: "/brand/icon-512.png", offlineAllowed: false };
const lyrics = { language: "Urdu", lines: Array.from({ length: 40 }, (_, i) => ({ startMs: i * 2000, text: `یہ ایک آزمائشی سطر ہے ${i}`, transliteration: `Test line ${i}` })) };
test.beforeEach(async ({ page }) => {
  await page.addInitScript(({ track }) => {
    localStorage.setItem("islamiclib-performance", "full");
    localStorage.setItem("islamiclib-player", JSON.stringify({ state: { queue: [track], currentIndex: 0, positionSeconds: 0, volume: 0.5, repeat: "off", shuffle: false, updatedAt: Date.now(), serverUpdatedAt: 0, syncedUserId: null }, version: 0 }));
  }, { track });
  await page.route("**/api/auth/session", (r) => r.fulfill({ json: { user: { id: "222222222222222222222222", name: "Mobile Test Administrator", email: "mobile@example.test", role: "SUPER_ADMIN" }, expires: "2099-01-01T00:00:00Z" } }));
  await page.route("**/api/library/**", (r) => r.fulfill({ json: { userId: "222222222222222222222222", state: null, favorited: false } }));
  await page.route("**/api/notifications**", (r) => r.fulfill({ json: { unread: 0, items: [] } }));
  await page.route("**/api/reminders**", (r) => r.fulfill({ json: { reminders: [] } }));
  await page.route("**/api/catalog/tracks/mobile-test/media", (r) => r.fulfill({ json: { audioUrl: new URL("/mobile-test.wav", r.request().url()).href } }));
  await page.route("**/mobile-test.wav", (r) => {
    const audio = silentRecording(90), range = r.request().headers().range;
    const start = Number(range?.match(/bytes=(\d+)-/)?.[1] || 0);
    return r.fulfill({ status: range ? 206 : 200, body: audio.subarray(start), contentType: "audio/wav", headers: { "Accept-Ranges": "bytes", ...(range ? { "Content-Range": `bytes ${start}-${audio.length - 1}/${audio.length}` } : {}) } });
  });
  await page.route("**/api/catalog/tracks/mobile-test/lyrics", (r) => r.fulfill({ json: { lyrics } }));
  await page.goto("/prayer-guide");
  // Hide only the development-tools badge, which overlaps fixed bottom controls in dev.
  await page.addStyleTag({ content: "nextjs-portal { display:none !important; }" });
  await expect(page.locator(".np-mini")).toBeVisible();
});

test("the profile menu fits a short screen and scrolls to its last item", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 480 });
  await page.locator(".profile-trigger").click();
  const menu = page.locator(".profile-menu");
  await expect(menu).toBeVisible();
  await expect.poll(() => menu.evaluate((e) => e.scrollHeight > e.clientHeight)).toBe(true);
  await menu.getByRole("menuitem", { name: "Sign out", exact: true }).scrollIntoViewIfNeeded();
  await expect(menu.getByRole("menuitem", { name: "Sign out", exact: true })).toBeInViewport();
  expect(await menu.evaluate((e) => e.scrollTop)).toBeGreaterThan(0);
  const box = await menu.boundingBox(); expect(box!.y + box!.height).toBeLessThanOrEqual(480);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320);
});

test("expanded artwork stays inside the viewport and short screens can scroll to controls", async ({ page }) => {
  for (const viewport of [{ width: 320, height: 480 }, { width: 390, height: 844 }, { width: 740, height: 390 }]) {
    await page.setViewportSize(viewport);
    await page.locator(".np-mini-copy").click();
    await expect(page.locator(".np-sheet")).toBeVisible();
    const art = page.locator(".np-stage-art");
    await expect(art).toBeInViewport();
    const box = await art.boundingBox(); expect(box!.x).toBeGreaterThanOrEqual(0); expect(box!.x + box!.width).toBeLessThanOrEqual(viewport.width);
    const layout = page.locator(".np-layout");
    await layout.evaluate((e) => { e.scrollTop = e.scrollHeight; });
    await expect(page.locator(".np-mobile-tabs")).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(viewport.width);
    await page.locator(".np-close").click();
    await expect(page.locator(".np-sheet")).toHaveCount(0);
  }
});

test("following later lyric lines scrolls only the lyrics container, not back to its top", async ({ page }) => {
  await page.locator(".np-mini-phone-actions .np-play").click();
  await expect.poll(() => page.locator("audio").evaluate((a: HTMLAudioElement) => a.readyState)).toBeGreaterThan(2);
  await page.locator(".np-mini-copy").click();
  await page.locator(".np-mobile-tabs").getByRole("button", { name: "Lyrics", exact: true }).click();
  await expect(page.locator(".player-lyrics-lines li")).toHaveCount(40);
  const scroller = page.locator(".player-lyrics-content");
  await page.locator("audio").evaluate((audio: HTMLAudioElement) => { audio.currentTime = 30; audio.dispatchEvent(new Event("timeupdate")); });
  await expect(page.locator(".player-lyrics-lines li[aria-current=time]")).toContainText("15");
  await expect.poll(() => scroller.evaluate((e) => e.scrollTop)).toBeGreaterThan(200);
  const previous = await scroller.evaluate((e) => e.scrollTop);
  const outer = await page.locator(".np-layout").evaluate((e) => e.scrollTop);
  const documentTop = await page.evaluate(() => scrollY);
  await page.locator("audio").evaluate((audio: HTMLAudioElement) => { audio.currentTime = 34; audio.dispatchEvent(new Event("timeupdate")); });
  await expect(page.locator(".player-lyrics-lines li[aria-current=time]")).toContainText("17");
  await expect.poll(() => scroller.evaluate((e) => e.scrollTop)).toBeGreaterThan(previous);
  expect(await page.locator(".np-layout").evaluate((e) => e.scrollTop)).toBe(outer);
  expect(await page.evaluate(() => scrollY)).toBe(documentTop);
});

test("a downward touch swipe closes the mini player and clears playback", async ({ page, context }) => {
  const box = await page.locator(".np-mini").boundingBox();
  const session = await context.newCDPSession(page);
  const x = box!.x + box!.width / 2, y = box!.y + 6;
  await session.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
  await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y + 25 }] });
  await session.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y + 60 }] });
  await session.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await expect(page.locator(".np-mini")).toHaveCount(0);
  expect(await page.locator("audio").evaluate((a: HTMLAudioElement) => a.paused)).toBe(true);
});

test("Google lyric translation keeps timing and original text available and reports provider failures", async ({ page }) => {
  await page.locator(".np-mini-copy").click();
  await page.locator(".np-mobile-tabs").getByRole("button", { name: "Lyrics", exact: true }).click();
  await expect(page.locator(".player-lyrics-lines li")).toHaveCount(40);
  const controls = page.locator(".player-lyrics .google-translation-control");
  await controls.locator(".ui-disclosure-trigger").click();
  await page.route("**/api/translate", (route) => route.fulfill({ status: 503, json: { error: "Google Cloud Translation is not configured." } }));
  await controls.getByRole("button", { name: "Translate with Google" }).click();
  await expect(controls.getByRole("status")).toContainText("not configured");
  await expect(page.locator(".player-lyrics-lines li").first()).toContainText(lyrics.lines[0].text);
  await page.unroute("**/api/translate");
  await page.route("**/api/translate", (route) => {
    const body = route.request().postDataJSON();
    return route.fulfill({ json: { lines: lyrics.lines.map((_, i) => `हिन्दी पंक्ति ${i}`), revision: body.revision, totalBatches: 1, generated: true } });
  });
  await controls.getByRole("button", { name: "Translate with Google" }).click();
  await expect(page.locator(".player-lyrics-lines li").first()).toContainText("हिन्दी पंक्ति 0");
  await expect(page.locator(".player-lyrics-lines button").nth(15)).toHaveAttribute("aria-label", /0:30/);
  await expect(controls.getByRole("status")).toContainText("unreviewed");
  await controls.getByRole("button", { name: "Show original" }).click();
  await expect(page.locator(".player-lyrics-lines li").first()).toContainText(lyrics.lines[0].text);
});

test("mobile Google interface translation controls are reachable and the original language remains available", async ({ page }) => {
  await page.locator(".nav-toggle").click();
  const control = page.locator(".mobile-nav-language .google-translation-control");
  await control.locator(".ui-disclosure-trigger").click();
  await control.getByRole("combobox", { name: "Interface translation language" }).click();
  await page.getByRole("option", { name: "Bengali", exact: true }).click();
  await expect(page.locator(".mobile-nav-panel")).toBeVisible();
  await expect(control.getByRole("combobox")).toContainText("Bengali");
  await page.route("**/api/translate", (route) => route.fulfill({ status: 503, json: { error: "Google Cloud Translation is not configured." } }));
  await control.getByRole("button", { name: "Translate with Google" }).click();
  await expect(control.getByRole("status")).toContainText("not configured");
  await expect(page.locator(".mobile-nav-language .language-inline").getByRole("button", { name: "English", exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
});

test("Radix player sliders and tabs work by keyboard and dialog returns focus", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  const opener = page.locator('.np-mini-copy');
  await opener.click();
  await expect(page.getByRole('dialog', { name: track.title })).toBeVisible();
  const volume = page.getByRole('slider', { name: 'Volume', exact: true }).filter({ visible: true });
  const previous = Number(await volume.getAttribute('aria-valuenow'));
  await volume.focus(); await page.keyboard.press('ArrowRight');
  await expect(volume).toHaveAttribute('aria-valuenow', String(Math.min(1, previous + 0.01)));
  const tabs = page.locator('.np-sheet [role=tab]');
  await tabs.first().focus(); await page.keyboard.press('ArrowRight', { delay: 80 });
  await expect(tabs.nth(1)).toBeFocused();
  await expect(tabs.nth(1)).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Escape');
  await expect(page.locator('.np-sheet')).toHaveCount(0);
  await expect(opener).toBeFocused();
});
