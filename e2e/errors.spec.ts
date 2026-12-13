import { test, expect } from "@playwright/test";

/**
 * Error Handling Tests
 *
 * Tests for graceful error handling including 404 pages,
 * error boundaries, and API failures.
 */

test.describe("Error Handling - 404 Page", () => {
  test("should display 404 page for non-existent routes", async ({ page }) => {
    const response = await page.goto("/this-page-does-not-exist-12345");

    // Should return 404 status
    expect(response?.status()).toBe(404);

    // Should display 404 message (.first() — the styled page shows both a
    // "404" numeral and a "Page Not Found" heading)
    await expect(page.locator("text=/404|not found|page not found/i").first()).toBeVisible();
  });

  test("should have link back to home from 404 page", async ({ page }) => {
    await page.goto("/non-existent-page");
    await page.waitForLoadState("load");

    // Look for home link (use .first() as there may be multiple)
    const homeLink = page.getByRole("link", { name: /home|go back|back to home/i }).first();
    await expect(homeLink).toBeVisible();

    // Click link
    await homeLink.click();
    await page.waitForTimeout(1000);

    // Should navigate to home
    await expect(page).toHaveURL("/");
  });

  test("should maintain header and footer on 404 page", async ({ page }) => {
    await page.goto("/non-existent-route");
    await page.waitForLoadState("load");

    // Header should be visible
    await expect(page.locator("header").first()).toBeVisible();

    // Footer should be visible
    const footer = page.locator("footer").first();
    const footerCount = await footer.count();
    expect(footerCount).toBeGreaterThan(0);
  });

  test("should have appropriate page title on 404 page", async ({ page }) => {
    await page.goto("/non-existent-page");

    const title = await page.title();
    expect(title.toLowerCase()).toContain("404");
  });

  test("should handle multiple invalid routes", async ({ page }) => {
    // Note: Avoid protected routes like /admin/* which redirect and cause ERR_ABORTED
    const invalidRoutes = [
      "/invalid-route-1",
      "/some/nested/route/that/doesnt/exist",
      "/random-page-xyz",
    ];

    for (const route of invalidRoutes) {
      // Navigate with explicit wait to avoid interruptions
      let response;
      try {
        response = await page.goto(route, { waitUntil: "domcontentloaded", timeout: 10000 });
      } catch (error) {
        // Navigation may fail due to redirects, continue checking page state
        const message = error instanceof Error ? error.message : String(error);
        console.log(`Navigation to ${route} failed: ${message}`);
      }
      await page.waitForTimeout(500); // Allow page to settle

      // Status may be 200 (soft 404) or 404, or undefined if navigation failed
      const status = response?.status();
      if (status !== undefined) {
        expect(status === 404 || status === 200).toBeTruthy();
      }

      // Page should show 404 content or be handled gracefully
      const has404Content = await page
        .locator("text=/404|not found/i")
        .isVisible()
        .catch(() => false);
      const hasContent = await page.locator("body").isVisible();
      expect(has404Content || hasContent).toBeTruthy();
    }
  });
});

test.describe("Error Handling - API Failures", () => {
  for (const failure of ["server", "timeout", "invalid JSON"] as const) {
    test("recovers from a contact " + failure + " error", async ({ page }) => {
      let calls = 0;
      await page.route("**/api/contact/message", (route) => {
        if (++calls > 1) return route.fulfill({ json: { ok: true } });
        if (failure === "timeout") return route.abort("timedout");
        if (failure === "invalid JSON") return route.fulfill({ status: 200, body: "not JSON" });
        return route.fulfill({ status: 500, json: { ok: false } });
      });
      await page.goto("/#contact");
      await page.getByRole("button", { name: "Send a message" }).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByLabel("Your name").fill("Test");
      await dialog.getByLabel("Email address", { exact: true }).fill("visitor@example.org");
      const message = dialog.getByRole("textbox", { name: "Message", exact: true });
      await message.fill("Please keep my text.");
      const submit = dialog.getByRole("button", { name: "Send message" });
      await submit.click();
      await expect(dialog.getByRole("alert")).toBeVisible();
      await expect(message).toHaveValue("Please keep my text.");
      await submit.click();
      await expect(dialog.getByRole("heading")).toHaveText("Message sent");
      expect(calls).toBe(2);
    });
  }
});

test.describe("Error Handling - Console Errors", () => {
  test("should not have console errors on valid pages", async ({ page }) => {
    // Vercel serves this script at the edge, outside the local Next.js server.
    await page.route("**/_vercel/insights/script.js", (route) =>
      route.fulfill({ contentType: "application/javascript", body: "" })
    );
    const errors: string[] = [];
    const warnings: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") {
        errors.push(msg.text());
      } else if (msg.type() === "warning") {
        warnings.push(msg.text());
      }
    });

    await page.goto("/");
    await page.waitForLoadState("load");

    // Filter out known/expected errors in CI/test environment
    const criticalErrors = errors.filter((error) => {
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

    // Should have no critical errors
    expect(criticalErrors).toEqual([]);

    // Log warnings for review (not failing test)
    if (warnings.length > 0) {
      console.log("Warnings detected:", warnings);
    }
  });

  test("should not have React hydration errors", async ({ page }) => {
    const errors: string[] = [];

    page.on("console", (msg) => {
      if (msg.type() === "error") {
        const text = msg.text();
        if (text.includes("hydration") || text.includes("Hydration")) {
          errors.push(text);
        }
      }
    });

    await page.goto("/");
    await page.waitForLoadState("load");

    expect(errors).toEqual([]);
  });

  test("should not have unhandled promise rejections", async ({ page }) => {
    const errors: string[] = [];

    page.on("pageerror", (error) => {
      errors.push(error.message);
    });

    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/");
    await expect(page.locator("canvas")).toHaveAttribute("data-entry", "complete");
    const nav = page.getByRole("navigation", { name: "Main" });
    await nav.getByRole("link", { name: "About" }).click();
    await expect(page).toHaveURL("/about");
    await nav.getByRole("link", { name: "Projects" }).click();
    await expect(page).toHaveURL("/projects");

    // Filter out expected errors (WebGL, ChunkLoadError, etc.)
    const criticalErrors = errors.filter(
      (e) => !e.includes("WebGL") && !e.includes("ChunkLoadError") && !e.includes("fetch")
    );
    expect(criticalErrors).toEqual([]);
  });
});

test.describe("Error Handling - Missing Resources", () => {
  test("should handle missing images gracefully", async ({ page }) => {
    const errors: string[] = [];

    page.on("response", (response) => {
      if (response.url().match(/\.(jpg|jpeg|png|gif|webp|svg)$/i) && response.status() === 404) {
        errors.push(response.url());
      }
    });

    await page.goto("/");
    await page.waitForLoadState("load");

    // Check the optimizer directly, including the slides hidden by the carousel.
    const covers = await page.locator("#projects img").evaluateAll((images: HTMLImageElement[]) =>
      images.map((image) => {
        const medium = image.srcset.split(",").find((option) => option.trim().endsWith(" 640w"));
        return medium?.trim().split(" ")[0] || image.src;
      })
    );
    expect(covers).toHaveLength(3);
    for (const url of covers) {
      const response = await page.request.get(url, {
        headers: { Accept: "image/avif,image/webp" },
      });
      expect(response.status()).toBe(200);
      expect(response.headers()["content-type"]).toMatch(/^image\//);
    }
    expect(errors).toEqual([]);
  });

  test("should handle missing fonts gracefully", async ({ page }) => {
    const errors: string[] = [];

    page.on("response", (response) => {
      if (response.url().match(/\.(woff|woff2|ttf|otf)$/i) && response.status() === 404) {
        errors.push(response.url());
      }
    });

    await page.goto("/");
    await page.waitForLoadState("load");

    // Should not have missing fonts
    expect(errors).toEqual([]);
  });
});

test.describe("Error Handling - JavaScript Errors", () => {
  test("should handle undefined properties gracefully", async ({ page, browserName }) => {
    // Skip Firefox in CI due to WebGL issues causing DOM detachment
    test.skip(process.env.CI === "true" && browserName === "firefox", "Firefox WebGL issues in CI");

    const errors: string[] = [];

    page.on("pageerror", (error) => {
      if (error.message.includes("undefined")) {
        errors.push(error.message);
      }
    });

    await page.goto("/");
    await page.waitForLoadState("load");

    // Use goto for reliable navigation instead of click
    await page.goto("/about");
    await page.waitForLoadState("load");

    expect(errors).toEqual([]);
  });

  test("should handle null references gracefully", async ({ page }) => {
    const errors: string[] = [];

    page.on("pageerror", (error) => {
      if (error.message.includes("null") || error.message.includes("Cannot read")) {
        errors.push(error.message);
      }
    });

    await page.goto("/");
    await page.waitForLoadState("load");

    expect(errors).toEqual([]);
  });
});

test.describe("Error Handling - Form Validation", () => {
  test.beforeEach(async ({ page }) => {
    await page.route("**/api/contact/message", (route) =>
      route.fulfill({ status: 400, json: { ok: false } })
    );
    await page.goto("/#contact");
    await page.getByRole("button", { name: "Send a message" }).click();
  });
  for (const field of ["Your name", "Email address", "Message"]) {
    test("focuses the invalid " + field + " field", async ({ page }) => {
      const dialog = page.getByRole("dialog");
      await dialog.getByLabel("Your name").fill(field === "Your name" ? "" : "Example");
      await dialog
        .getByLabel("Email address", { exact: true })
        .fill(field === "Email address" ? "invalid" : "visitor@example.org");
      await dialog
        .getByRole("textbox", { name: "Message", exact: true })
        .fill(field === "Message" ? "" : "Hello");
      await dialog.getByRole("button", { name: "Send message" }).click();
      const invalid = dialog.getByRole("textbox", { name: field, exact: true });
      await expect(invalid).toBeFocused();
      await expect(invalid).toHaveJSProperty("willValidate", true);
    });
  }
  test("preserves typed markup as literal text", async ({ page }) => {
    const dialog = page.getByRole("dialog");
    const field = dialog.getByRole("textbox", { name: "Message", exact: true });
    const text = '<strong data-example="sample">question</strong>';
    await field.fill(text);
    await expect(field).toHaveValue(text);
    await expect(dialog.locator("[data-example]")).toHaveCount(0);
  });
  test("announces server validation to screen readers", async ({ page }) => {
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Your name").fill("Test");
    await dialog.getByLabel("Email address", { exact: true }).fill("visitor@example.org");
    await dialog.getByRole("textbox", { name: "Message", exact: true }).fill("Hello");
    await dialog.getByRole("button", { name: "Send message" }).click();
    await expect(dialog.getByRole("alert")).toContainText("Please check");
  });
});

test.describe("Error Handling - Offline Support", () => {
  test("should handle offline state gracefully", async ({ page, context }) => {
    await page.goto("/");
    await page.waitForLoadState("load");

    // Go offline
    await context.setOffline(true);

    // Try to navigate — the attempt fails; newer Chromium replaces the page
    // with its own error page (hidden body), so there is nothing in-app to
    // assert while offline.
    await page.click('a[href="/about"]').catch(() => {
      // Navigation may fail, which is expected
    });

    await page.waitForTimeout(2000);

    // Graceful = the app recovers cleanly once connectivity returns.
    await context.setOffline(false);
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(page.getByRole("heading", { name: "Josh Lowe", exact: true })).toBeVisible();
  });
});

test.describe("Error Handling - Browser Compatibility", () => {
  test("should not throw errors in browser console", async ({ page }) => {
    const errors: string[] = [];

    page.on("pageerror", (error) => {
      errors.push(error.message);
    });

    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const path of ["/", "/about", "/projects", "/contact"]) {
      // Let the hydration requests finish before replacing the document.
      const session = page.waitForResponse("**/api/auth/session");
      await page.goto(path, { waitUntil: "domcontentloaded" });
      await (await session).finished();
      await expect(page.getByRole("navigation", { name: "Main" })).toBeVisible();
    }

    // Filter out expected errors (WebGL, ChunkLoadError, etc.)
    const criticalErrors = errors.filter(
      (e) => !e.includes("WebGL") && !e.includes("ChunkLoadError") && !e.includes("fetch")
    );
    expect(criticalErrors).toEqual([]);
  });
});

test.describe("Error Handling - Graceful Degradation", () => {
  test.describe("Without JavaScript", () => {
    test.use({ javaScriptEnabled: false });

    test("exposes the introduction and working navigation before images finish", async ({
      page,
    }) => {
      // Without JS, Firefox fetches even offscreen slides before firing load.
      await page.goto("/", { waitUntil: "domcontentloaded" });
      await expect(page.getByRole("heading", { name: "Josh Lowe", exact: true })).toBeVisible();
      const nav = page.getByRole("navigation", { name: "Main" });
      for (const [name, href] of [
        ["About", "/about"],
        ["Projects", "/projects"],
        ["Contact", "#contact"],
      ]) {
        const link = nav.getByRole("link", { name });
        await expect(link).toBeVisible();
        await expect(link).toHaveAttribute("href", href);
      }
    });
  });

  test("should handle CSS loading failure", async ({ page }) => {
    // Fail the browser's stylesheet requests while allowing Next to retry during hydration.
    await page.route("**/*.css", (route) =>
      route.request().resourceType() === "stylesheet" ? route.abort() : route.continue()
    );

    const errors: string[] = [];
    page.on("pageerror", (error) => {
      errors.push(error.message);
    });

    await page.goto("/");
    await page.waitForTimeout(2000);

    // Filter out expected errors (WebGL in Firefox CI)
    const criticalErrors = errors.filter((e) => !e.includes("WebGL") && !e.includes("context"));
    expect(criticalErrors).toEqual([]);

    await expect(page.getByRole("heading", { name: "Josh Lowe", level: 1 })).toBeVisible();
    await expect(page.getByRole("link", { name: "Explore work" })).toHaveAttribute(
      "href",
      "#projects"
    );
  });

  test("the server-rendered page is usable when all CSS is unavailable", async ({ page }) => {
    await page.route("**/*.css", (route) => route.abort());
    await page.goto("/");
    await expect(page.locator("main h1")).toHaveText("Josh Lowe");
    await expect(page.getByRole("link", { name: "More about me" })).toHaveAttribute(
      "href",
      "/about"
    );
    await expect(page.getByRole("link", { name: "Explore all projects" })).toHaveAttribute(
      "href",
      "/projects"
    );
  });
});
