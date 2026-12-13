import { expect, test } from "@playwright/test";
import { linkTab } from "./fixtures/keyboard";

const destinations = [
  { name: "About", href: "/about", heading: "Josh Lowe" },
  { name: "Projects", href: "/projects", heading: "All projects" },
  { name: "Contact", href: "/#contact", heading: "Let’s talk" },
];

for (const width of [1280, 375]) {
  test.describe("Main navigation at " + width + "px", () => {
    test.use({ viewport: { width, height: 760 }, contextOptions: { reducedMotion: "reduce" } });
    test.beforeEach(async ({ page }) => {
      await page.goto("/");
      await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
    });

    test("shows all three destinations without a menu", async ({ page }) => {
      const nav = page.getByRole("navigation", { name: "Main" });
      await expect(nav.getByRole("link")).toHaveText(destinations.map((d) => d.name));
      for (const d of destinations)
        await expect(nav.getByRole("link", { name: d.name })).toBeInViewport();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true
      );
    });
    for (const destination of destinations) {
      test("opens " + destination.name + " from home", async ({ page }) => {
        const link = page
          .getByRole("navigation", { name: "Main" })
          .getByRole("link", { name: destination.name });
        await link.click();
        await expect(page).toHaveURL(destination.href);
        await expect(
          page.getByRole("heading", { name: destination.heading, exact: true }).first()
        ).toBeInViewport();
        if (destination.name !== "Contact")
          await expect(link).toHaveAttribute("aria-current", "page");
      });
    }

    test("returns to the introduction from a detail page", async ({ page }) => {
      await page.goto("/projects/cinemr");
      await expect(
        page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Projects" })
      ).toHaveAttribute("aria-current", "page");
      await page.getByRole("link", { name: "Josh Lowe, home" }).click();
      await expect(page).toHaveURL("/#home");
      await expect(page.locator("#intro")).toBeInViewport();
    });

    test("keeps navigation available during scrolling", async ({ page }) => {
      const header = page.getByRole("banner");
      await expect(header).toHaveAttribute("data-top", "true");
      await page.locator("#projects").scrollIntoViewIfNeeded();
      await expect(header).toHaveAttribute("data-top", "false");
      await expect(header).toBeInViewport();
    });
    test("can be traversed using the keyboard", async ({ page, browserName }) => {
      await page.getByRole("link", { name: "Josh Lowe, home" }).focus();
      for (const { name } of destinations) {
        await page.keyboard.press(linkTab(browserName));
        await expect(
          page.getByRole("navigation", { name: "Main" }).getByRole("link", { name })
        ).toBeFocused();
      }
      await page.keyboard.press("Enter");
      await expect(page.locator("#contact")).toBeInViewport();
    });
    test("preserves browser history between the biography and archive", async ({ page }) => {
      const nav = page.getByRole("navigation", { name: "Main" });
      await nav.getByRole("link", { name: "About" }).click();
      await expect(page).toHaveURL("/about");
      await nav.getByRole("link", { name: "Projects" }).click();
      await expect(page).toHaveURL("/projects");
      await page.goBack();
      await expect(page).toHaveURL("/about");
      await page.goForward();
      await expect(page).toHaveURL("/projects");
    });
  });
}

test("links to contact from an interior page", async ({ page }) => {
  await page.goto("/about");
  await page
    .getByRole("navigation", { name: "Main" })
    .getByRole("link", { name: "Contact" })
    .click();
  await expect(page).toHaveURL("/#contact");
  await expect(page.locator("#contact")).toBeInViewport();
});
test("opens external project resources separately", async ({ page }) => {
  await page.goto("/projects");
  const link = page.locator('main a[href^="/projects/"]').first();
  await link.click();
  await expect(page.locator("article h1")).toBeVisible();
  for (const resource of await page.locator('article a[href^="https://"]').all()) {
    await expect(resource).toHaveAttribute("target", "_blank");
    await expect(resource).toHaveAttribute("rel", /noreferrer/);
  }
});
