import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("islamiclib-performance", "full"));
});

test("required Radix checkbox participates in form validation, FormData and reset", async ({ page }) => {
  await page.goto("/copyright/report");
  await page.getByLabel("Your name or organization").fill("Test owner");
  await page.getByLabel("Contact email").fill("owner@example.test");
  await page.getByLabel("Identify the work and describe your rights").fill("This is a local test of the rights declaration checkbox.");
  const checkbox = page.getByRole("checkbox", { name: /I confirm that I am the rights holder/ });
  await expect(checkbox).toBeEnabled();
  await expect(checkbox).toHaveAttribute("aria-required", "true");
  const form = page.locator("form.auth-form");
  expect(await form.evaluate((el: HTMLFormElement) => el.checkValidity())).toBe(false);
  await checkbox.focus(); await page.keyboard.press("Space");
  await expect(checkbox).toBeChecked();
  expect(await form.evaluate((el: HTMLFormElement) => el.checkValidity())).toBe(true);
  expect(await form.evaluate((el: HTMLFormElement) => new FormData(el).get("claimOfAuthority"))).toBe("on");
  await form.evaluate((el: HTMLFormElement) => el.reset());
  await expect(checkbox).not.toBeChecked();
  expect(await form.evaluate((el: HTMLFormElement) => new FormData(el).has("claimOfAuthority"))).toBe(false);
});

test("search disclosure keeps form values when closed and exposes keyboard state", async ({ page }) => {
  await page.goto("/search");
  await expect(page.locator(".search-advanced")).toHaveAttribute("data-hydrated", "true");
  const trigger = page.locator(".search-advanced > .ui-disclosure-trigger");
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await trigger.focus(); await page.keyboard.press("Enter");
  await expect(trigger).toHaveAttribute("aria-expanded", "true");
  await page.locator('#search-artist').fill('Test reciter');
  await trigger.click();
  await expect(page.locator('#search-artist')).not.toBeVisible();
  expect(await trigger.evaluate((el) => new FormData(el.closest('form')!).get('artist'))).toBe('Test reciter');
  await trigger.click();
  await expect(page.locator('#search-artist')).toHaveValue('Test reciter');
  const remember = page.getByRole('checkbox', { name: 'Remember search terms on this device' });
  await remember.check(); await expect(remember).toBeChecked();
});

test("Quran radio options support arrow keys and toggles retain pressed state", async ({ page }) => {
  await page.goto('/quran');
  const radios = page.locator('.khatam-options [role="radio"]');
  await radios.first().focus();
  await page.keyboard.press('ArrowRight', { delay: 80 });
  await expect(radios.nth(1)).toBeFocused();
  await expect(radios.nth(1)).toBeChecked();
  await page.goto('/quran/1');
  const translation = page.getByRole('button', { name: 'Translation', exact: true });
  await expect(translation).toHaveAttribute('data-hydrated', 'true');
  const before = await translation.getAttribute('aria-pressed');
  await translation.click();
  await expect(translation).toHaveAttribute('aria-pressed', before === 'true' ? 'false' : 'true');
});

test("first-visit chooser is a Radix modal and Escape applies the documented default", async ({ page }) => {
  await page.goto('/prayer-guide');
  await page.evaluate(() => localStorage.removeItem('islamiclib-performance'));
  // Add a later init script so this reload simulates a first visit.
  await page.addInitScript(() => { if (!sessionStorage.getItem('radix-first-visit')) { localStorage.removeItem('islamiclib-performance'); sessionStorage.setItem('radix-first-visit', 'yes'); } });
  await page.reload();
  const dialog = page.getByRole('dialog', { name: 'Choose your experience' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toHaveAttribute('data-state', 'open');
  await page.keyboard.press('Escape');
  await expect.poll(() => page.evaluate(() => localStorage.getItem('islamiclib-performance'))).toBe('full');
});
