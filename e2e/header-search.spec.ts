import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("islamiclib-performance", "full"));
});

test("header quick search shows results and carries the query to advanced search", async ({ page }) => {
  await page.route("**/api/catalog/tracks?*", async (route) => {
    const url = new URL(route.request().url());
    expect(url.searchParams.get("q")).toBe("peace & light");
    expect(url.searchParams.get("limit")).toBe("6");
    await route.fulfill({ json: { items: [{ id: "1", slug: "peace", title: "Peace and Light", primaryArtist: { name: "Example artist", slug: "example" }, language: "English", durationSeconds: 120 }], total: 1 } });
  });
  await page.goto("/");
  await page.locator(".header-search").click();
  const dialog = page.getByRole("dialog", { name: "Search" });
  await expect(dialog).toBeVisible();
  const input = dialog.locator("input[name=q]");
  await expect(input).toBeFocused();
  await input.fill("peace & light");
  const result = dialog.getByRole("link", { name: /Peace and Light/ });
  await expect(result).toHaveAttribute("href", "/tracks/peace");
  await expect(dialog.getByText("Example artist")).toBeVisible();
  await expect(dialog.getByRole("link", { name: /Advanced search and filters/ })).toHaveAttribute("href", "/search?q=peace%20%26%20light");
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(page.locator(".header-search")).toBeFocused();
});

test("quick search handles empty and unavailable responses", async ({ page }) => {
  await page.route("**/api/catalog/tracks?*", async (route) => {
    const q = new URL(route.request().url()).searchParams.get("q");
    if (q === "unavailable") await route.fulfill({ status: 503, json: { error: "Unavailable" } });
    else await route.fulfill({ json: { items: [], total: 0 } });
  });
  await page.goto("/");
  await page.locator(".header-search").click();
  const dialog = page.getByRole("dialog", { name: "Search" });
  const input = dialog.locator("input[name=q]");
  await input.fill("missing");
  await expect(dialog.getByText("No published recordings match those filters.")).toBeVisible();
  await input.fill("unavailable");
  await expect(dialog.getByText("The collection is temporarily unavailable.")).toBeVisible();
  await expect(dialog.getByRole("link", { name: /Advanced search and filters/ })).toBeVisible();
});
