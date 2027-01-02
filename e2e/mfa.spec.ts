import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { PrismaClient } from "@prisma/client";
import { TOTP } from "otpauth";
import bcrypt from "bcryptjs";
import { hashIp } from "../lib/observability/ip";

test.use({ screenshot: "off", video: "off", trace: "off" });

test("enable an authenticator, require a second factor and recover with two proofs", async ({
  page,
  context,
  baseURL,
}) => {
  test.skip(!baseURL || new URL(baseURL).hostname !== "localhost", "Disposable server only");
  test.setTimeout(60000);
  const db = new PrismaClient({
    datasourceUrl: "postgresql://portfolio:local-only@127.0.0.1:55433/portfolio",
  });
  const email = randomUUID() + "@example.test";
  const password = randomUUID();
  const replacement = randomUUID();
  const ip = `2001:db8::${email.slice(0, 4)}:${email.slice(4, 8)}`;
  await context.setExtraHTTPHeaders({ "x-forwarded-for": ip });
  const login = async (value: string, code = "") => {
    await page.locator('[name="email"]').fill(email);
    await page.locator('[name="password"]').fill(value);
    await page.locator('[name="code"]').fill(code);
    await page.getByRole("button", { name: "Login", exact: true }).click();
  };
  try {
    const { id } = await db.adminUser.create({
      data: { email, passwordHash: await bcrypt.hash(password, 10) },
    });
    await page.goto("/admin/login");
    await login(password);
    const button = page.getByRole("button", { name: "Two-step verification" });
    if (process.env.PW_REQUIRE_MFA === "1") {
      await expect(page.getByText("Secure your admin account")).toBeVisible();
      await expect(page.getByText("Recent projects")).toHaveCount(0);
      for (const route of ["summary", "about", "contact", "password"]) {
        expect((await context.request.get("/api/admin/" + route)).status()).toBe(401);
      }
      await page.goto("/admin/settings");
      await expect(page).toHaveURL(/admin\/dashboard$/);
    }
    await button.click();
    await page.getByRole("button", { name: "Set up authenticator" }).click();
    const setup = page.getByRole("form", { name: "Set up authenticator" });
    const secret = await setup.locator("code").textContent();
    const backup = (await setup.locator("pre").innerText()).trim().split("\n");
    expect(backup.length).toBe(8);
    const otp = new TOTP({ secret: secret! });
    await setup.getByRole("checkbox").check();
    await setup.getByLabel("Current password").fill(password);
    await setup.getByLabel("Code from the new app").fill(otp.generate());
    await setup.getByRole("button", { name: "Enable authenticator" }).click();
    await expect(page.getByRole("status")).toContainText("Authenticator enabled");
    await login(password);
    await expect(page.getByText("Enter your authenticator or recovery code.")).toBeVisible();
    await page.getByText("Forgot password?").click();
    const form = page.getByRole("form", { name: "Recover password" });
    await form.getByLabel("Email").fill(email);
    await form.getByLabel("Recovery code").fill(backup[0]);
    await form.getByLabel("New password", { exact: true }).fill(replacement);
    await form.getByLabel("Confirm new password").fill(replacement);
    // Exercise the next permitted slot without reusing the enrollment code.
    await form
      .getByLabel("Authenticator code")
      .fill(otp.generate({ timestamp: Date.now() + 30000 }));
    await form.getByRole("button", { name: "Reset password" }).click();
    await expect(page.getByRole("status")).toContainText("Password changed");
    await login(replacement, backup[1]);
    await expect(button).toBeVisible();
    await expect(page.getByText("Recent projects")).toBeVisible();
    expect((await context.request.get("/api/admin/summary")).status()).toBe(200);
    const row = await db.adminMfa.findUniqueOrThrow({ where: { adminId: id } });
    expect(row.recoveryHashes.length).toBe(6);
    expect(row.encryptedSeed.includes(secret!)).toBe(false);
    await button.click();
    await expect(page.getByText("Authenticator enabled")).toBeVisible();
  } finally {
    await db.adminUser.deleteMany({ where: { email } });
    await db.activityLog.deleteMany({
      where: { entityType: "Login", entityId: hashIp(ip), action: "attempt" },
    });
    await db.$disconnect();
  }
});
