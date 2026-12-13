import { test, expect, type Page } from "@playwright/test";

async function openForm(page: Page) {
  await page.getByRole("button", { name: "Send a message" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  return {
    dialog,
    name: dialog.getByLabel("Your name"),
    email: dialog.getByLabel("Email address", { exact: true }),
    message: dialog.getByRole("textbox", { name: "Message", exact: true }),
    send: dialog.getByRole("button", { name: "Send message" }),
  };
}
async function fillForm(page: Page) {
  const form = await openForm(page);
  await form.name.fill("Example");
  await form.email.fill("test@example.com");
  await form.message.fill("How did you build Pitch Vision?");
  return form;
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  // All messages in this suite stay in the browser.
  await page.route("**/api/contact/message", (route) => route.fulfill({ json: { ok: true } }));
  await page.goto("/contact");
  await expect(page.locator("#contact")).toBeInViewport();
});

test("redirects old contact URLs to the homepage section", async ({ page }) => {
  await expect(page).toHaveURL("/#contact");
  await expect(page.getByRole("heading", { name: "Let’s talk" })).toBeInViewport();
});
test("uses the homepage title and canonical URL", async ({ page }) => {
  await expect(page).toHaveTitle(/Josh Lowe/);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    /^https:\/\/jlowe\.ai\/?$/
  );
});
test("offers direct email", async ({ page }) => {
  await expect(page.getByRole("link", { name: "Email", exact: true })).toHaveAttribute(
    "href",
    "mailto:joshlowe.cs@gmail.com"
  );
});
test("confirms a successful copy", async ({ page }) => {
  await page.evaluate(() =>
    Object.defineProperty(navigator, "clipboard", { value: { writeText: async () => {} } })
  );
  await page.getByRole("button", { name: "Copy email address" }).click();
  await expect(page.getByText("Email copied")).toBeVisible();
});
test("offers selectable text if clipboard access is denied", async ({ page }) => {
  await page.evaluate(() => Object.defineProperty(navigator, "clipboard", { value: undefined }));
  await page.getByRole("button", { name: "Copy email address" }).click();
  await expect(page.locator("#contact").getByRole("status")).toContainText("joshlowe.cs@gmail.com");
});
test("returns to the introduction", async ({ page }) => {
  await page.getByRole("link", { name: "Back to top" }).click();
  await expect(page.locator("#intro")).toBeInViewport();
});
test("names the dialog and its inputs", async ({ page }) => {
  const { dialog, name, email, message } = await openForm(page);
  await expect(dialog).toHaveAccessibleName("Send a message");
  for (const field of [name, email, message]) await expect(field).toHaveAttribute("required", "");
});
test("dismisses with the close button", async ({ page }) => {
  const { dialog } = await openForm(page);
  await dialog.getByRole("button", { name: "Close message form" }).click();
  await expect(dialog).toBeHidden();
});
test("closes on Escape and keeps unsent text", async ({ page }) => {
  const { message } = await fillForm(page);
  await page.keyboard.press("Escape");
  await openForm(page);
  await expect(message).toHaveValue("How did you build Pitch Vision?");
});
test("does not submit empty fields", async ({ page }) => {
  const { name, send } = await openForm(page);
  await send.click();
  await expect(name).toBeFocused();
});
test("validates email before sending", async ({ page }) => {
  const { email, send } = await fillForm(page);
  await email.fill("invalid");
  await send.click();
  await expect(email).toBeFocused();
});
test("rejects whitespace-only messages", async ({ page }) => {
  const { message, send, dialog } = await fillForm(page);
  await message.fill("   ");
  await send.click();
  await expect(dialog.getByRole("alert")).toHaveText("Please enter your name and message.");
});
test("prevents duplicate submissions while a request is pending", async ({ page }) => {
  let finish!: () => void;
  const waiting = new Promise<void>((resolve) => {
    finish = resolve;
  });
  await page.route("**/api/contact/message", async (route) => {
    await waiting;
    await route.fulfill({ json: { ok: true } });
  });
  const { send, dialog } = await fillForm(page);
  await send.click();
  try {
    await expect(dialog.locator('button[type="submit"], form button').first()).toBeDisabled();
  } finally {
    finish();
  }
  await expect(dialog.getByRole("heading")).toHaveText("Message sent");
});
test("posts the entered message to the site and clears it on success", async ({ page }) => {
  const { dialog, send } = await fillForm(page);
  const request = page.waitForRequest("**/api/contact/message");
  await send.click();
  expect((await request).method()).toBe("POST");
  expect((await request).postDataJSON()).toMatchObject({
    name: "Example",
    email: "test@example.com",
    message: "How did you build Pitch Vision?",
  });
  await expect(dialog.getByRole("heading")).toHaveText("Message sent");
  await page.keyboard.press("Escape");
  await expect((await openForm(page)).message).toHaveValue("");
});
for (const [status, text] of [
  [400, "Please check"],
  [429, "Too many messages"],
  [502, "couldn’t be sent"],
  [503, "couldn’t be sent"],
] as const) {
  test("keeps the draft and explains response " + status, async ({ page }) => {
    await page.route("**/api/contact/message", (route) =>
      route.fulfill({ status, json: { ok: false } })
    );
    const { dialog, send, message } = await fillForm(page);
    await send.click();
    await expect(dialog.getByRole("alert")).toContainText(text);
    await expect(message).toHaveValue("How did you build Pitch Vision?");
  });
}
test("handles a network failure", async ({ page }) => {
  await page.route("**/api/contact/message", (route) => route.abort());
  const { send, dialog } = await fillForm(page);
  await send.click();
  await expect(dialog.getByRole("alert")).toContainText("couldn’t be sent");
});
for (const width of [320, 390, 768]) {
  test("keeps contact controls accessible at " + width + "px", async ({ page }) => {
    await page.setViewportSize({ width, height: 740 });
    await expect(page.getByRole("button", { name: "Copy email address" })).toBeVisible();
    const { dialog, send } = await openForm(page);
    expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
    await send.scrollIntoViewIfNeeded();
    await expect(send).toBeInViewport();
  });
}
