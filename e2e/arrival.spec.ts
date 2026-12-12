import { expect, test } from "@playwright/test";

test("the homepage intro runs once and can be replayed or skipped", async ({ page }) => {
  await page.goto("/design", { waitUntil: "domcontentloaded" });
  const hasWebGL = await page.evaluate(
    () => !!document.createElement("canvas").getContext("webgl2")
  );
  test.skip(!hasWebGL, "The animation needs WebGL 2");

  const skip = page.getByRole("button", { name: "Skip intro" });
  const replay = page.getByRole("button", { name: "Replay intro" });
  await expect(skip).toBeVisible();
  await expect(page.locator("canvas")).toHaveAttribute("data-entry", "complete");
  await expect(page.getByRole("heading", { name: "Josh Lowe" })).toBeVisible();

  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(replay).toBeVisible();
  await expect(skip).toHaveCount(0);
  await replay.click();
  await expect(skip).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(replay).toBeVisible();
  await replay.click();
  await skip.click();
  await expect(page.getByRole("link", { name: "Explore work" })).toBeVisible();
});

test("direct section links bypass the opening", async ({ page }) => {
  await page.goto("/design#about");
  await expect(page.getByRole("button", { name: "Skip intro" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "About me" })).toBeInViewport();
  await expect(page.getByRole("link", { name: "About", exact: true })).toHaveAttribute(
    "aria-current",
    "location"
  );
});

test("reduced motion reveals the content with animation stopped", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/design");
  await expect(page.locator("canvas")).toHaveAttribute("data-entry", "complete");
  await expect(page.getByRole("button", { name: "Pause animation" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Josh Lowe" })).toBeVisible();
  await page.getByRole("link", { name: "Explore work" }).click();
  await expect(page.getByRole("heading", { name: "Selected projects" })).toBeInViewport();
});
