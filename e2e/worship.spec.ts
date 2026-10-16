import { test, expect } from "@playwright/test";
import { silentRecording } from "./helpers/recording";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("islamiclib-performance", "full"));
  await page.route("https://cdn.islamic.network/**", (route) => route.fulfill({ body: silentRecording(), contentType: "audio/wav" }));
  await page.route("https://www.hisnmuslim.com/audio/ar/**", (route) => route.fulfill({ body: silentRecording(), contentType: "audio/wav" }));
});

test("Asr Fard has four separate illustrated rak‘ah sections", async ({ page }) => {
  await page.goto("/prayer-guide");
  await expect(page.locator("main.worship-page[data-hydrated]:visible")).toHaveAttribute("data-hydrated", "true");
  await expect(page.locator(".main-nav").getByRole("link", { name: "Prayer", exact: true })).toBeVisible();
  await expect(page.locator(".worship-sidebar")).toBeVisible();
  await page.getByRole("button", { name: /Asr.*4 Fard/ }).click();
  await page.locator('.prayer-block-card[href="/prayer-guide/asr/fard"]').click();
  await expect(page.locator("main.worship-page[data-hydrated]:visible")).toHaveAttribute("data-hydrated", "true");
  await expect(page.locator(".rakah-section")).toHaveCount(4);
  await page.getByRole("button", { name: "Expand all rak‘ahs" }).click();
  await expect(page.locator('.rakah-section[data-state="open"]')).toHaveCount(4);
  await expect(page.locator(".rakah-section").nth(2).getByRole("heading", { name: "An additional surah" })).toHaveCount(0);
  const bow = page.locator(".rakah-section").first().locator(".rakah-movement").filter({ has: page.getByRole("heading", { name: "Bow with humility" }) });
  await bow.locator(".ui-disclosure-trigger").click();
  await bow.getByRole("button", { name: "Play step: Bow with humility" }).click();
  await expect(page.locator(".prayer-tour audio")).toHaveAttribute("src", "https://www.hisnmuslim.com/audio/ar/33.mp3");
  await expect(page.locator(".prayer-tour")).toHaveAttribute("data-status", "playing");
  await page.getByRole("button", { name: "Following an imam", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Stand and follow the imam" })).toBeVisible();
});

test("Radix preparation checkbox works by keyboard and the mobile guide fits", async ({ page }) => {
  await page.goto("/prayer-guide");
  await expect(page.locator("main.worship-page[data-hydrated]:visible")).toHaveAttribute("data-hydrated", "true");
  const checkbox = page.getByRole("checkbox", { name: "Wudu, and ghusl when required" });
  await checkbox.focus();
  await page.keyboard.press("Space");
  await expect(checkbox).toBeChecked();
  await page.keyboard.press("Space");
  await expect(checkbox).not.toBeChecked();
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto("/prayer-guide/isha/witr");
  await expect(page.locator("main.worship-page[data-hydrated]:visible")).toHaveAttribute("data-hydrated", "true");
  await expect(page.locator(".rakah-section")).toHaveCount(3);
  await page.getByRole("button", { name: "Expand all rak‘ahs" }).click();
  const qunut = page.locator(".rakah-section").nth(2).locator(".rakah-movement").filter({ has: page.getByRole("heading", { name: "Extra takbir & Qunut" }) });
  await qunut.locator(".ui-disclosure-trigger").click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test("Hisn collection loads a chapter on demand and recovers from errors", async ({ page }) => {
  let fails = true;
  await page.route("**/api/worship/hisn/17", (route) => route.fulfill({
    status: fails ? 502 : 200, contentType: "application/json",
    body: JSON.stringify(fails ? { error: "Source temporarily unavailable." } : { entries: [{ ID: 33, ARABIC_TEXT: "سبحان ربي العظيم", LANGUAGE_ARABIC_TRANSLATED_TEXT: "Subhana Rabbiyal-Azim", TRANSLATED_TEXT: "Glory be to my Lord, the Magnificent.", REPEAT: 3, AUDIO: "http://www.hisnmuslim.com/audio/ar/33.mp3" }] }),
  }));
  await page.goto("/dua");
  await expect(page.locator("main.worship-page[data-hydrated]:visible")).toHaveAttribute("data-hydrated", "true");
  await page.getByRole("button", { name: "Hisn al-Muslim · 132 chapters" }).click();
  await expect(page.locator(".hisn-chapters > .ui-disclosure")).toHaveCount(132);
  await page.getByRole("searchbox", { name: "Search Hisn al-Muslim chapters" }).fill("bowing");
  await page.locator(".hisn-chapters .ui-disclosure-trigger").click();
  await expect(page.locator(".hisn-entries").getByRole("alert")).toContainText("Source temporarily unavailable");
  fails = false;
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(page.locator(".hisn-entries")).toContainText("Glory be to my Lord");
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});


test("tour pauses at an unavailable opening, then plays, advances, pauses, resumes and stops", async ({ page }) => {
  await page.goto("/prayer-guide/asr/fard");
  await expect(page.locator("main.worship-page[data-hydrated]:visible")).toHaveAttribute("data-hydrated", "true");
  const tour = page.locator(".prayer-tour");
  const audio = tour.locator("audio");
  await tour.getByRole("button", { name: "Play learning tour", exact: true }).click();
  await expect(tour).toHaveAttribute("data-status", "reading");
  await tour.getByRole("button", { name: "Next step", exact: true }).click();
  await expect(tour).toHaveAttribute("data-status", "playing");
  await expect(audio).toHaveAttribute("src", "https://www.hisnmuslim.com/audio/ar/28.mp3");
  await expect.poll(() => audio.evaluate((a: HTMLAudioElement) => a.currentTime)).toBeGreaterThan(0);
  await tour.getByRole("button", { name: "Pause", exact: true }).click();
  await expect(tour).toHaveAttribute("data-status", "paused");
  expect(await audio.evaluate((a: HTMLAudioElement) => a.paused)).toBe(true);
  await tour.getByRole("button", { name: "Resume", exact: true }).click();
  await expect(tour).toHaveAttribute("data-status", "playing");
  // Exercise the browser media ended event using the silent transport fixture.
  await audio.evaluate((a: HTMLAudioElement) => { a.playbackRate = 8; });
  await expect(audio).toHaveAttribute("src", "https://cdn.islamic.network/quran/audio/128/ar.alafasy/1.mp3", { timeout: 10000 });
  await tour.getByRole("button", { name: "Stop", exact: true }).click();
  await expect(tour).toHaveAttribute("data-status", "idle");
  await expect(audio).not.toHaveAttribute("src");
  await expect(page.locator('.rakah-movement[data-current]')).toHaveCount(0);
});

test("individual step stops after its recordings and switching mode cancels playback", async ({ page }) => {
  await page.goto("/prayer-guide/asr/fard");
  await expect(page.locator("main.worship-page[data-hydrated]:visible")).toHaveAttribute("data-hydrated", "true");
  const tour = page.locator(".prayer-tour");
  const audio = tour.locator("audio");
  await page.getByRole("button", { name: "Play step: Bow with humility" }).first().click();
  await expect(tour).toHaveAttribute("data-status", "playing");
  await audio.evaluate((a: HTMLAudioElement) => { a.playbackRate = 16; });
  await expect(tour).toHaveAttribute("data-status", "complete", { timeout: 15000 });
  await expect(tour).toContainText("Step recording complete");
  await expect(audio).toHaveAttribute("src", "https://www.hisnmuslim.com/audio/ar/33.mp3");
  await tour.getByRole("button", { name: "Restart learning tour" }).click();
  await page.getByRole("button", { name: "Following an imam", exact: true }).click();
  await expect(tour).toHaveAttribute("data-status", "idle");
  await tour.getByRole("button", { name: "Play learning tour", exact: true }).click();
  await tour.getByRole("button", { name: "Next step", exact: true }).click();
  await expect(tour).toHaveAttribute("data-status", "reading");
  await expect(tour).toContainText("silent follower step");
  await expect(audio).not.toHaveAttribute("src");
});

test("failed recordings pause with a retry instead of silently advancing", async ({ page }) => {
  await page.route("**/audio/ar/28.mp3", (route) => route.abort());
  await page.goto("/prayer-guide/asr/fard");
  await expect(page.locator("main.worship-page[data-hydrated]:visible")).toHaveAttribute("data-hydrated", "true");
  const tour = page.locator(".prayer-tour");
  await page.getByRole("button", { name: "Play step: Praise before recitation" }).click();
  await expect(tour).toHaveAttribute("data-status", "error");
  await expect(tour.getByRole("alert")).toContainText("could not play");
  await page.unroute("**/audio/ar/28.mp3");
  await tour.getByRole("button", { name: "Retry step" }).click();
  await expect(tour).toHaveAttribute("data-status", "playing");
});

test("Dua and prayer styles survive client navigation, mobile sizing and reduced motion", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/dua");
  await expect(page.locator("main.worship-page[data-hydrated]:visible")).toHaveAttribute("data-hydrated", "true");
  const border = await page.locator(".dua-featured").evaluate((e) => getComputedStyle(e).borderRadius);
  expect(border).not.toBe("0px");
  await page.locator(".worship-sidebar").getByRole("link", { name: "Prayer / Namaz guide" }).click();
  await page.locator('.prayer-block-card[href="/prayer-guide/asr/fard"]').click();
  await expect(page.locator(".rakah-section")).toHaveCount(4);
  await page.getByRole("button", { name: "Play step: Praise before recitation" }).click();
  await expect(page.locator(".prayer-tour")).toHaveAttribute("data-status", "playing");
  await page.locator(".worship-sidebar").getByRole("link", { name: "Dua & daily reflection" }).click();
  await expect(page.locator(".prayer-tour")).toBeHidden();
  // Next Activity preserves hidden DOM, but playback and state must be stopped.
  await expect(page.locator(".prayer-tour")).toHaveAttribute("data-status", "idle");
  await expect(page.locator(".prayer-tour audio")).not.toHaveAttribute("src");
  expect(await page.locator(".dua-featured").evaluate((e) => getComputedStyle(e).borderRadius)).toBe(border);
  await page.setViewportSize({ width: 320, height: 844 });
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.goBack();
  await expect(page.locator(".prayer-tour")).toBeVisible();
  await expect(page.locator(".prayer-tour")).toHaveAttribute("data-status", "idle");
  await page.getByRole("button", { name: "Play step: Praise before recitation" }).click();
  await expect(page.locator(".prayer-tour")).toHaveAttribute("data-status", "playing");
  expect(errors).toEqual([]);
});

test("a complete four-rakah tour crosses section boundaries and ends at the final salam", async ({ page }) => {
  test.setTimeout(90000);
  await page.goto("/prayer-guide/asr/fard");
  await expect(page.locator("main.worship-page[data-hydrated]:visible")).toHaveAttribute("data-hydrated", "true");
  const tour = page.locator(".prayer-tour");
  await tour.locator("audio").evaluate((a: HTMLAudioElement) => { a.defaultPlaybackRate = 16; a.playbackRate = 16; });
  await tour.getByRole("button", { name: "Play learning tour", exact: true }).click();
  await tour.getByRole("button", { name: "Next step", exact: true }).click();
  await expect(tour.getByRole("heading", { name: "Close with peace", exact: true })).toBeVisible({ timeout: 75000 });
  await expect(tour).toHaveAttribute("data-status", "reading");
  await tour.getByRole("button", { name: "Finish learning tour", exact: true }).click();
  await expect(tour).toHaveAttribute("data-status", "complete");
  await expect(tour).toContainText("Learning tour complete");
  await expect(tour.getByRole("heading", { name: "Close with peace", exact: true })).toBeVisible();
  await expect(page.locator('.rakah-section[data-state="open"]')).toHaveCount(4);
  await expect(page.locator('.rakah-section').last().locator('.rakah-movement[data-current]')).toHaveCount(1);
});

test("Witr pauses at Qunut with an honest missing-recording notice", async ({ page }) => {
  await page.goto("/prayer-guide/isha/witr");
  await expect(page.locator("main.worship-page[data-hydrated]:visible")).toHaveAttribute("data-hydrated", "true");
  const tour = page.locator(".prayer-tour");
  await tour.getByRole("button", { name: "Play learning tour", exact: true }).click();
  for (let i = 0; i < 35; i++) {
    if (await tour.getByRole("heading", { name: "Extra takbir & Qunut", exact: true }).count()) break;
    await tour.getByRole("button", { name: "Next step", exact: true }).click();
  }
  await expect(tour).toHaveAttribute("data-status", "reading");
  await expect(tour).toContainText("No substitute recording is played");
  await expect(tour.locator("audio")).not.toHaveAttribute("src");
  await expect(page.locator('.rakah-section').nth(2)).toHaveAttribute("data-state", "open");
  await tour.getByRole("button", { name: "Next step", exact: true }).click();
  await expect(tour).toHaveAttribute("data-status", "playing");
  await expect(tour.getByRole("heading", { name: "Bow with humility", exact: true })).toBeVisible();
});

test("reciter selection changes prayer URLs, stops playback, persists, and works in the Quran reader", async ({ page }) => {
  test.setTimeout(90000);
  const requested: string[] = [];
  page.on("request", (request) => { if (request.url().startsWith("https://cdn.islamic.network/")) requested.push(request.url()); });
  await page.goto("/prayer-guide/asr/fard");
  await expect(page.locator("main.worship-page[data-hydrated]:visible")).toHaveAttribute("data-hydrated", "true");
  const select = page.getByRole("combobox", { name: "Qur’an reciter" });
  await expect(select).toContainText("Mishary Rashid Alafasy");
  expect(requested).toEqual([]);
  await page.getByRole("button", { name: "Play step: Stand and recite", exact: true }).click();
  await expect(page.locator(".prayer-tour")).toHaveAttribute("data-status", "playing");
  await expect(page.locator(".prayer-tour audio")).toHaveAttribute("src", "https://cdn.islamic.network/quran/audio/128/ar.alafasy/1.mp3");
  await select.click();
  await page.getByRole("option", { name: "Mahmoud Khalil Al-Husary", exact: true }).click();
  await expect(page.locator(".prayer-tour")).toHaveAttribute("data-status", "idle");
  await expect(page.locator(".prayer-tour audio")).not.toHaveAttribute("src");
  await page.getByRole("button", { name: "Play step: Stand and recite", exact: true }).click();
  await expect(page.locator(".prayer-tour audio")).toHaveAttribute("src", "https://cdn.islamic.network/quran/audio/128/ar.husary/1.mp3");
  await expect(page.locator(".prayer-tour")).toContainText("AlQuran Cloud · Mahmoud Khalil Al-Husary");
  await select.click();
  await page.getByRole("option", { name: "Abdullah Basfar", exact: true }).click();
  await page.reload();
  await expect(select).toContainText("Abdullah Basfar");
  await expect(page.locator(".prayer-tour")).toHaveAttribute("data-status", "idle");
  expect(requested.some((url) => url.includes("ar.abdullahbasfar"))).toBe(false);
  await page.goto("/quran/1");
  await expect(select).toContainText("Abdullah Basfar");
  await page.getByRole("button", { name: "Recite from verse 1", exact: true }).click();
  await expect(page.locator(".recitation-bar")).toContainText("Abdullah Basfar");
  await expect.poll(() => requested.at(-1)).toContain("/192/ar.abdullahbasfar/1.mp3");
  await select.click();
  await page.getByRole("option", { name: "Abdurrahman As-Sudais", exact: true }).click();
  await expect(page.locator(".recitation-bar")).toHaveCount(0);
  await page.getByRole("button", { name: "Recite from verse 1", exact: true }).click();
  await expect.poll(() => requested.at(-1)).toContain("/192/ar.abdurrahmaansudais/1.mp3");
  await expect.poll(() => requested.at(-1), { timeout: 10000 }).toContain("/192/ar.abdurrahmaansudais/2.mp3");
});

test("invalid saved reciters fall back safely and selection remains usable without storage", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("islamiclib-quran-reciter", "ar.unknown"));
  await page.goto("/prayer-guide/asr/fard");
  const select = page.getByRole("combobox", { name: "Qur’an reciter" });
  await expect(select).toContainText("Mishary Rashid Alafasy");
  await page.evaluate(() => {
    const original = Storage.prototype.setItem;
    Storage.prototype.setItem = function (key, value) {
      if (key === "islamiclib-quran-reciter") throw new DOMException("Storage blocked", "SecurityError");
      original.call(this, key, value);
    };
  });
  await select.click();
  await page.getByRole("option", { name: "Ali Al-Hudhaify", exact: true }).click();
  await expect(select).toContainText("Ali Al-Hudhaify");
  await page.getByRole("button", { name: "Play step: Stand and recite", exact: true }).click();
  await expect(page.locator(".prayer-tour audio")).toHaveAttribute("src", "https://cdn.islamic.network/quran/audio/128/ar.hudhaify/1.mp3");
});

test("the reciter selector works by keyboard and fits the mobile dark theme", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 });
  await page.goto("/prayer-guide/asr/fard");
  await expect(page.locator("main.worship-page[data-hydrated]:visible")).toHaveAttribute("data-hydrated", "true");
  await page.getByRole("button", { name: "Switch to dark theme", exact: true }).click();
  const select = page.getByRole("combobox", { name: "Qur’an reciter" });
  await select.focus();
  await page.keyboard.press("Space");
  await expect(page.getByRole("option", { name: "Mishary Rashid Alafasy", exact: true })).toBeFocused();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("option", { name: "Mahmoud Khalil Al-Husary", exact: true })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(select).toContainText("Mahmoud Khalil Al-Husary");
  await select.click();
  await expect(page.getByRole("option", { name: "Ali Al-Hudhaify", exact: true })).toBeInViewport();
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.keyboard.press("Escape");
});
