import { test, expect } from "@playwright/test";

test.describe("Home Page", () => {
  test.beforeEach(async ({ page }) => {
    // Vercel serves this script at the edge, outside the local Next.js server.
    await page.route("**/_vercel/insights/script.js", (route) =>
      route.fulfill({ contentType: "application/javascript", body: "" })
    );
    await page.goto("/");
  });

  test("should load successfully", async ({ page }) => {
    await expect(page).toHaveTitle(/Josh Lowe/i);
    await expect(page).toHaveURL("/");
  });

  test("should have correct meta description", async ({ page }) => {
    const metaDescription = await page.locator('meta[name="description"]');
    await expect(metaDescription).toHaveAttribute("content", /.+/);
  });

  test("should display hero section", async ({ page }) => {
    // Wait for page to load
    await page.waitForLoadState("domcontentloaded");

    // The title labels the opening scene.
    const heroSection = page.locator("section#home");
    await expect(heroSection).toBeVisible({ timeout: 10000 });

    // Check for key hero elements (typing animation or main heading)
    await expect(
      page.getByText(/intelligent AI systems|production ML pipelines|build|Josh|engineer/i).first()
    ).toBeVisible({ timeout: 15000 });
  });

  test("introduces the author and links to the full biography", async ({ page }) => {
    const about = page.locator("#about");
    await expect(about).toContainText("Leidos");
    await expect(about.getByRole("link", { name: "More about me" })).toHaveAttribute(
      "href",
      "/about"
    );
  });
  test("displays the featured carousel and archive link", async ({ page }) => {
    const section = page.locator("#projects");
    await expect(section.getByRole("link", { name: /View project/ })).toHaveCount(1);
    await expect(section.getByRole("link", { name: "Explore all projects" })).toHaveAttribute(
      "href",
      "/projects"
    );
  });
  test("should have no console errors on load", async ({ page }) => {
    await expect(page.locator("canvas")).toHaveAttribute("data-entry", "complete");
    const consoleErrors = (await page.consoleMessages())
      .filter((msg) => msg.type() === "error")
      .map((msg) => msg.text());

    // Filter out known warnings/errors that are acceptable in CI/test environment
    const criticalErrors = consoleErrors.filter((error) => {
      const ignoredPatterns = [
        "MSW",
        "Service Worker",
        "Fetch API polyfill",
        // GitHub API calls may fail in CI (no external network or rate limits)
        "Direct API fetch failed",
        "GitHubContributionGraph",
        "react-github-calendar",
        "ChunkLoadError",
        // NextAuth session errors in test environment
        "[next-auth]",
        "CLIENT_FETCH_ERROR",
        "operation was aborted",
        // API calls that may fail when database is empty or network issues
        "400 (Bad Request)",
        "400",
        "Failed to load resource",
        "Load failed",
        "TypeError: Load failed",
        // WebGL/Three.js errors in Firefox CI (no GPU support)
        "THREE.WebGLRenderer",
        "WebGL context could not be created",
        "WebGL creation failed",
        "AllowWebgl2",
        "Error creating WebGL context",
        // React error boundary catches (graceful degradation)
        "Error caught by boundary",
        "recreate this component tree",
      ];
      return !ignoredPatterns.some((pattern) => error.includes(pattern));
    });

    expect(criticalErrors).toHaveLength(0);
  });

  test("should have accessible navigation", async ({ page }) => {
    const navigation = page.locator("nav").first();
    await expect(navigation).toBeVisible();

    // Check for main nav links
    await expect(page.getByRole("link", { name: /home/i }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: /about/i }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: /projects/i }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: /contact/i }).first()).toBeVisible();
  });

  test("should load without JavaScript errors", async ({ page }) => {
    await expect(page.locator("canvas")).toHaveAttribute("data-entry", "complete");
    const errors = await page.pageErrors();

    // Filter out WebGL errors (expected in Firefox CI)
    const criticalErrors = errors.filter(
      (e) => !e.message?.includes("WebGL") && !e.message?.includes("context")
    );
    expect(criticalErrors).toHaveLength(0);
  });

  test("should have proper semantic HTML structure", async ({ page }) => {
    await expect(page.locator("header")).toBeVisible();
    await expect(page.locator('main, [role="main"]').first()).toBeVisible();
    await expect(page.locator("main > section")).toHaveCount(4);
  });

  test("closes with contact options and a return link", async ({ page }) => {
    const section = page.locator("#contact");
    await expect(section.getByRole("button", { name: "Send a message" })).toBeVisible();
    await expect(section.getByRole("link", { name: "Back to top" })).toHaveAttribute(
      "href",
      "#home"
    );
  });
  test("should handle scroll smoothly", async ({ page }) => {
    await page.waitForLoadState("load");

    // Wait for page content to be ready
    await page.waitForTimeout(1000);

    // Check if page is scrollable
    const pageInfo = await page.evaluate(() => ({
      scrollHeight: document.body.scrollHeight,
      clientHeight: document.documentElement.clientHeight,
      isScrollable: document.body.scrollHeight > document.documentElement.clientHeight,
    }));

    // If page is scrollable, verify scroll works
    if (pageInfo.isScrollable) {
      await page.evaluate(() => window.scrollTo({ top: 300, behavior: "instant" }));
      await page.waitForTimeout(300);

      const scrollY = await page.evaluate(() => window.scrollY);
      // Should have scrolled at least some amount
      expect(scrollY).toBeGreaterThan(0);
    } else {
      // Page is not scrollable (content fits in viewport) - that's acceptable
      expect(pageInfo.scrollHeight).toBeGreaterThan(0);
    }
  });
});

test.describe("Home Page - Mobile", () => {
  test.use({
    viewport: { width: 375, height: 667 },
  });

  test("should be responsive on mobile", async ({ page, browserName }) => {
    // Skip Firefox in CI due to WebGL issues
    test.skip(process.env.CI === "true" && browserName === "firefox", "Firefox WebGL issues in CI");

    await page.goto("/");
    await page.waitForLoadState("domcontentloaded");
    await page.waitForTimeout(500);

    await expect(page.getByRole("navigation", { name: "Main" }).getByRole("link")).toHaveCount(3);
    expect(await page.evaluate(() => document.body.scrollWidth <= window.innerWidth)).toBe(true);
  });
  test("should display hero content on mobile", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("domcontentloaded");

    // The title labels the opening scene.
    const heroContent = page.locator("section#home");
    await expect(heroContent).toBeVisible({ timeout: 10000 });

    // Verify some content is visible
    await expect(page.getByRole("heading").first()).toBeVisible({ timeout: 15000 });
  });
});

test.describe("Home Page - Performance", () => {
  test("should load within acceptable time", async ({ page }) => {
    const startTime = Date.now();

    await page.goto("/");
    await page.waitForLoadState("load");

    const loadTime = Date.now() - startTime;

    // Page should load within 5 seconds
    expect(loadTime).toBeLessThan(5000);
  });

  test("should have images with proper alt text", async ({ page }) => {
    await page.goto("/");
    await page.waitForLoadState("load");

    const images = await page.locator("img").all();

    for (const img of images) {
      const alt = await img.getAttribute("alt");
      // Images should have alt attribute (can be empty for decorative images)
      expect(alt !== null).toBeTruthy();
    }
  });
});
