import { expect, test } from "@playwright/test";

test("the homepage intro runs once and can be replayed without skip or pause controls", async ({
  page,
}) => {
  await page.goto("/", { waitUntil: "domcontentloaded" });
  const skip = page.getByRole("button", { name: "Skip intro" });
  const replay = page.getByRole("button", { name: "Replay intro" });
  await expect(skip).toHaveCount(0);
  await expect(page.locator("canvas")).toHaveAttribute("data-entry", "complete");
  await expect(page.getByRole("heading", { name: "Josh Lowe" })).toBeVisible();

  if ((await page.locator("canvas").getAttribute("data-static")) === "true") {
    await expect(replay).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Explore work" })).toBeVisible();
    const poster = await page
      .locator("#home")
      .evaluate((home) => getComputedStyle(home, "::before").backgroundImage);
    expect(poster).toContain("arrival");
    return;
  }

  await page.reload({ waitUntil: "domcontentloaded" });
  await expect(replay).toBeVisible();
  await expect(skip).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Pause|Play animation/ })).toHaveCount(0);
  await replay.click();
  await expect(page.locator("canvas")).toHaveAttribute("data-entry", "flight");
  await expect(skip).toHaveCount(0);
  await expect(replay).toBeVisible();
  await expect(page.getByRole("link", { name: "Explore work" })).toBeVisible();
});

test("direct section links bypass the opening", async ({ page }) => {
  await page.goto("/#about");
  await expect(page.getByRole("button", { name: "Skip intro" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "About me" })).toBeInViewport();
  await expect(page.getByRole("link", { name: "About", exact: true })).toHaveAttribute(
    "aria-current",
    "location"
  );
});

test("reduced motion reveals the content with animation stopped", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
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
  await page.goto("/");
  await nav.getByRole("link", { name: "About" }).click();
  await expect(page).toHaveURL(/\/about$/);
  await expect(page.getByRole("link", { name: "Introduction" })).toBeVisible();
  await home.click();
  await expect(page).toHaveURL(/#home$/);
  const projects = nav.getByRole("link", { name: "Projects" });
  await projects.click();
  await expect(page).toHaveURL(/\/projects$/);
  await expect(page.getByRole("heading", { level: 1, name: "All projects" })).toBeVisible();
  const cards = page.locator('main a[href^="/projects/"]');
  const total = await cards.count();
  expect(total).toBeGreaterThan(3);
  await expect(page.getByRole("group", { name: "Category" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Pitch Vision" })).toBeVisible();
  await expect(cards.filter({ hasText: "CineMR" }).locator("small")).toHaveText("2025–2026");
  await expect(cards.filter({ hasText: "Pitch Vision" }).locator("small")).toHaveText("2026");
  await page.getByRole("combobox", { name: "Technology" }).selectOption({ index: 1 });
  await expect(cards).not.toHaveCount(total);
  await projects.click();
  await expect(cards).toHaveCount(total);
  await expect(page).toHaveURL(/\/projects$/);
});

test("the carousel wraps and retains its selection across the project archive", async ({
  page,
}) => {
  await page.goto("/#projects");
  const section = page.locator("#projects");
  const card = section.getByRole("link", { name: /View project/ });
  const first = "Pitch Vision";
  await expect(card).toHaveCount(1);
  await expect(card).toContainText(first);
  await section.getByRole("button", { name: "Previous project" }).click();
  await expect(card).toContainText("Code Repair Benchmark");
  await section.getByRole("button", { name: "Next project" }).click();
  await expect(card).toContainText(first);
  await card.focus();
  await page.keyboard.press("ArrowRight");
  await expect(card).toContainText("CineMR");
  await expect(card).toBeFocused();
  await page.keyboard.press("ArrowLeft");
  await expect(card).toContainText(first);
  await section.getByRole("button", { name: "Show Code Repair Benchmark" }).click();
  await expect(card).toHaveAttribute("href", "/projects/cross-model-apr-benchmark");
  const before = await section.evaluate((el) => el.getBoundingClientRect().height);
  await section.getByRole("link", { name: "Explore all projects" }).click();
  await expect(page.getByRole("heading", { name: "All projects" })).toBeInViewport();
  await expect(page.locator("html")).not.toHaveAttribute("data-project-transition", "");
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
  await page.getByRole("link", { name: "Selected projects" }).click();
  await expect(card).toBeInViewport();
  await expect(card).toContainText("Code Repair Benchmark");
  await expect(page.locator("html")).not.toHaveAttribute("data-project-transition", "");
  expect(await section.evaluate((el) => el.getBoundingClientRect().height)).toBe(before);
  await card.click();
  await expect(
    page.getByRole("heading", { level: 1, name: "Code Repair Benchmark" })
  ).toBeVisible();
  await page.goBack();
  await expect(card).toBeInViewport();
  await expect(card).toContainText("Code Repair Benchmark");
});

test("the home page leads with Leidos and returns through the scene", async ({ page }) => {
  await page.goto("/#contact");
  await expect(page.locator("#intro + p + div > p").first()).toContainText("Software Engineer");
  await expect(page.locator("#intro + p + div > p").last()).toContainText("M.S.");
  await expect(page.getByText(/Orlando|GitHub|LinkedIn|joshlowe.cs@gmail.com/)).toHaveCount(0);
  const top = page.getByRole("link", { name: "Back to top" });
  await expect(top).toBeInViewport();
  const from = await page.evaluate(() => window.scrollY);
  await top.click();
  await page.waitForTimeout(320);
  const during = await page.evaluate(() => window.scrollY);
  expect(during).toBeLessThan(from);
  expect(during).toBeGreaterThan(0);
  await expect(page.getByRole("heading", { name: "Josh Lowe" })).toBeFocused();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});

test("contact submits in the site and keeps the message if delivery fails", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/#contact");
  let attempts = 0;
  await page.route("**/api/contact/message", (route) => {
    attempts++;
    return route.fulfill({ status: attempts === 1 ? 502 : 200, json: { ok: attempts > 1 } });
  });
  await page.getByRole("button", { name: "Send a message" }).click();
  await page.getByLabel("Your name").fill("Example");
  await page.getByLabel("Email address", { exact: true }).fill("visitor@example.com");
  const message = page.getByRole("textbox", { name: "Message", exact: true });
  await message.fill("Testing");
  const send = page.getByRole("button", { name: "Send message" });
  await send.click();
  await expect(page.getByRole("dialog").getByRole("alert")).toBeVisible();
  await expect(message).toHaveValue("Testing");
  await send.click();
  await expect(page.getByRole("heading", { name: "Message sent" })).toBeVisible();
});
