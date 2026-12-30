import { test, expect } from "@playwright/test";

test.use({ contextOptions: { reducedMotion: "reduce" } });

test.beforeEach(async ({ page }) => {
  await page.route("**/*", (route) => {
    if (["GET", "HEAD"].includes(route.request().method())) return route.continue();
    return route.abort();
  });
});

test("a visitor can reach a case study from the home page", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.getByRole("link", { name: "Explore work" }).click();
  const selected = page.getByRole("link", { name: /View project/ });
  await expect(selected).toBeInViewport();
  await selected.click();
  await expect(page).toHaveURL(/\/projects\/[^/]+$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("a visitor can open the contact dialog without sending mail", async ({ page }) => {
  await page.goto("/#contact");
  await page.getByRole("button", { name: "Send a message" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Your name" })).toBeEditable();
});

test("signed-out admin requests stay behind login", async ({ page }) => {
  await page.goto("/admin/dashboard");
  await expect(page).toHaveURL(/\/admin\/login(\?|$)/);
  await expect(page.locator('input[name="password"][type="password"]')).toBeVisible();
});
