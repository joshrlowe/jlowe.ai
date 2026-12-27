import { test, expect, type Page } from "@playwright/test";

// Compare the shipped fallback artwork, layout and typography in Linux Chromium.
// The moving WebGL scene is exercised separately by arrival.spec.ts.
const sizes = {
  phone: { width: 390, height: 844 },
  tablet: { width: 768, height: 1024 },
  desktop: { width: 1280, height: 800 },
};
const routes = {
  home: "/",
  bio: "/about",
  archive: "/projects",
  detail: "/projects/cinemr",
  selected: "/#projects",
  contact: "/#contact",
  dialog: "/#contact",
  filtered: "/projects?tool=Python",
};

async function ready(page: Page, path: string) {
  await page.goto(path);
  await expect(page.locator("canvas")).toHaveAttribute("data-static", "true");
  await expect(page.locator("main h1")).toBeVisible();
  if (path.startsWith("/#")) await expect(page.locator(path.slice(1))).toBeInViewport();
  if (path.includes("?")) await expect(page.getByRole("combobox")).toHaveValue("Python");
  await page.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all(
      Array.from(document.images, (image) => {
        image.loading = "eager";
        return image.decode();
      })
    );
  });
}

for (const [size, viewport] of Object.entries(sizes)) {
  test.describe(size, () => {
    test.use({ viewport });
    for (const [name, path] of Object.entries(routes)) {
      test(name, async ({ page }) => {
        await ready(page, path);
        if (name === "dialog") {
          await page.getByRole("button", { name: "Send a message" }).click();
          await expect(page.getByRole("dialog")).toBeVisible();
        }
        await expect(page).toHaveScreenshot(`${name}-${size}.png`, {
          animations: "disabled",
          maxDiffPixelRatio: 0.001,
        });
      });
    }
  });
}
