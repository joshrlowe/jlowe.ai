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

test("the main navigation opens the full biography and unfiltered project list", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const nav = page.getByRole("navigation", { name: "Main" });
  const home = page.getByRole("link", { name: "Josh Lowe, home" });
  await page.goto("/design");
  await nav.getByRole("link", { name: "About" }).click();
  await expect(page).toHaveURL(/\/design\/about$/);
  await expect(page.getByRole("link", { name: "Introduction" })).toBeVisible();
  await home.click();
  await expect(page).toHaveURL(/\/design#home$/);
  const projects = nav.getByRole("link", { name: "Projects" });
  await projects.click();
  await expect(page).toHaveURL(/\/design\/projects$/);
  await expect(page.getByRole("heading", { level: 1, name: "All projects" })).toBeVisible();
  const cards = page.locator('main a[href^="/design/projects/"]');
  const total = await cards.count();
  expect(total).toBeGreaterThan(3);
  await page.getByRole("button", { name: "Machine learning", exact: true }).click();
  await expect(cards).not.toHaveCount(total);
  await projects.click();
  await expect(cards).toHaveCount(total);
  await expect(page).toHaveURL(/\/design\/projects$/);
});

test("the carousel wraps and retains its selection across the project archive", async ({
  page,
}) => {
  await page.goto("/design#projects");
  const section = page.locator("#projects");
  const card = section.getByRole("link", { name: /View project/ });
  const first = "Code Repair Benchmark";
  await expect(card).toHaveCount(1);
  await expect(card).toContainText(first);
  await section.getByRole("button", { name: "Previous project" }).click();
  await expect(card).toContainText("NutriLLaVA");
  await section.getByRole("button", { name: "Next project" }).click();
  await expect(card).toContainText(first);
  await card.focus();
  await page.keyboard.press("ArrowRight");
  await expect(card).toContainText("Ace Service Group");
  await expect(card).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(card).toContainText(first);
  await section.getByRole("button", { name: "Show Ace Service Group" }).click();
  await expect(card).toHaveAttribute("href", "/design/projects/ace-service-group");
  const before = await section.evaluate((el) => el.getBoundingClientRect().height);
  await section.getByRole("link", { name: "Explore all projects" }).click();
  await expect(page.getByRole("heading", { name: "All projects" })).toBeInViewport();
  await expect(page.locator("html")).not.toHaveAttribute("data-project-transition", "");
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await page.getByRole("link", { name: "Selected projects" }).click();
  await expect(card).toBeInViewport();
  await expect(card).toContainText("Ace Service Group");
  await expect(page.locator("html")).not.toHaveAttribute("data-project-transition", "");
  expect(await section.evaluate((el) => el.getBoundingClientRect().height)).toBe(before);
  await card.click();
  await expect(page.getByRole("heading", { level: 1, name: "Ace Service Group" })).toBeVisible();
  await page.goBack();
  await expect(card).toBeInViewport();
  await expect(card).toContainText("Ace Service Group");
});
