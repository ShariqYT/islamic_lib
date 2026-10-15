import { expect, test } from "@playwright/test";

test("a visitor can move from the home page to the about page and policy links", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: /Find a sound\s+for this moment\./ })).toBeVisible();
  await page.getByRole("link", { name: "Our purpose" }).click();
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.getByRole("heading", { name: /Some songs\s+become part of us\./ })).toBeVisible();
  await expect(page.getByRole("link", { name: "Privacy" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Terms" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Copyright" })).toBeVisible();
});

test("sign-in links lead to account creation without requiring credentials", async ({ page }) => {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Email address" })).toBeVisible();
  await expect(page.getByLabel("Password")).toBeVisible();
  await page.getByRole("link", { name: "Create an account" }).click();
  await expect(page).toHaveURL(/\/register$/);
  await expect(page.getByRole("heading", { name: "Create account" })).toBeVisible();
});

test("verified creator directory is public and explains profile verification", async ({ page }) => {
  const response = await page.goto("/creators");
  expect(response?.ok()).toBeTruthy();
  await expect(page.getByRole("heading", { name: /Meet the voices behind the work/ })).toBeVisible();
  await expect(page.getByText(/Verification confirms the creator profile/)).toBeVisible();
});

test("the theme preference toggles and persists across navigation", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => localStorage.removeItem("nasheedlibrary-theme"));
  await page.reload();
  const themeButton = page.getByRole("button", { name: "Switch to dark theme" });
  await expect(themeButton).toBeVisible();
  await themeButton.click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("button", { name: "Switch to light theme" })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("link", { name: "Our purpose" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("private collection routes require an authenticated session", async ({ page }) => {
  for (const route of ["/library/liked", "/library/albums", "/library/artists", "/library/playlists"]) {
    await page.goto(route);
    await expect(page).toHaveURL(/\/login\?callbackUrl=/);
    await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
  }
});

test("search history is opt-in and can be cleared on this device", async ({ page }) => {
  await page.goto("/search");
  await expect(page.getByRole("checkbox", { name: "Remember search terms on this device" })).not.toBeChecked();
  await page.getByRole("searchbox", { name: "Search title, artist, album, or transliteration" }).fill("nasheed");
  await page.getByRole("checkbox", { name: "Remember search terms on this device" }).check();
  await page.getByRole("button", { name: /^Search/ }).click();
  await expect(page).toHaveURL(/\/search\?.*q=nasheed/);
  await expect(page.getByRole("button", { name: "nasheed", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Clear history" }).click();
  await expect(page.getByRole("heading", { name: "Recent searches" })).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => {
    const history = JSON.parse(localStorage.getItem("nasheedlibrary-search-history") ?? "null") as { searches?: string[] } | null;
    return history?.searches ?? [];
  })).toEqual([]);
  await page.getByRole("checkbox", { name: "Remember search terms on this device" }).uncheck();
  await page.reload();
  await expect(page.getByRole("checkbox", { name: "Remember search terms on this device" })).not.toBeChecked();
});

test("offline recordings page is installable and keeps downloads on this device", async ({ page }) => {
  const manifestResponse = await page.request.get("/manifest.webmanifest");
  expect(manifestResponse.ok()).toBeTruthy();
  const manifest = await manifestResponse.json() as { display?: string; start_url?: string };
  expect(manifest.display).toBe("standalone");
  expect(manifest.start_url).toBe("/offline");

  await page.goto("/offline");
  await expect(page.getByRole("heading", { name: /Your offline recordings/ })).toBeVisible();
  await expect(page.getByText("No recordings are saved on this device yet.")).toBeVisible();
  await expect(page.getByText(/not synced to your account or available to other listeners/)).toBeVisible();
});
