import { randomUUID } from "node:crypto";
import { test, expect } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { hashIp } from "../lib/observability/ip";

test.use({ trace: "off", video: "off", screenshot: "off" });

test("a dashboard password change revokes other admin sessions and replaces the old login", async ({
  page,
  context,
  playwright,
  baseURL,
}) => {
  test.skip(!baseURL || new URL(baseURL).hostname !== "localhost", "Disposable test site only");
  test.setTimeout(60000);
  const db = new PrismaClient({
    datasourceUrl: "postgresql://portfolio:local-only@127.0.0.1:55433/portfolio",
  });
  const email = randomUUID() + "@example.test";
  const original = randomUUID();
  const replacement = randomUUID();
  // Isolate the login quota of each local browser project and retry.
  const ip = `2001:db8::${email.slice(0, 4)}:${email.slice(4, 8)}`;
  await context.setExtraHTTPHeaders({ "x-forwarded-for": ip });
  const login = async (password: string) => {
    await page.locator('input[name="email"]').fill(email);
    await page.locator('input[name="password"]').fill(password);
    await page.getByRole("button", { name: "Login" }).click();
  };
  try {
    await db.adminUser.create({ data: { email, passwordHash: await bcrypt.hash(original, 10) } });
    await page.goto("/admin/login");
    await login(original);
    const change = page.getByRole("button", { name: "Change password" });
    await expect(change).toBeVisible();
    const previous = await playwright.request.newContext({
      baseURL,
      storageState: await context.storageState(),
    });
    try {
      expect((await previous.get("/api/admin/summary")).status()).toBe(200);
      await page.setViewportSize({ width: 375, height: 812 });
      await change.click();
      const form = page.getByRole("form", { name: "Change password" });
      await expect(form).toBeVisible();
      expect(await form.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true);
      const current = form.getByLabel("Current password");
      const save = form.getByRole("button", { name: "Save password" });
      await current.fill(randomUUID());
      await form.getByLabel("New password", { exact: true }).fill(replacement);
      await form.getByLabel("Confirm new password").fill(replacement);
      await save.click();
      await expect(form.getByRole("alert")).toContainText("current password is incorrect");
      await current.fill(original);
      const saved = page.waitForResponse("**/api/admin/password");
      await save.click();
      expect((await saved).status()).toBe(204);
      await expect(page.getByRole("status")).toContainText("Password changed");
      expect((await previous.get("/api/admin/summary")).status()).toBe(401);
      expect((await previous.post("/api/admin/password")).status()).toBe(401);
      const dashboard = await previous.get("/admin/dashboard", { maxRedirects: 0 });
      expect(dashboard.headers().location).toContain("/admin/login");
      expect(await (await previous.get("/api/auth/session")).json()).not.toHaveProperty("user");
    } finally {
      await previous.dispose();
    }
    await login(original);
    await expect(page.getByText("Invalid email or password")).toBeVisible();
    await login(replacement);
    await expect(change).toBeVisible();
  } finally {
    await db.adminUser.deleteMany({ where: { email } });
    await db.activityLog.deleteMany({
      where: { entityType: "Login", entityId: hashIp(ip), action: "attempt" },
    });
    await db.$disconnect();
  }
});
