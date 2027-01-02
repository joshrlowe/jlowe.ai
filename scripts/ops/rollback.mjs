// This driver only runs against the two loopback processes in the disposable drill.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { request } from "playwright";
import bcrypt from "bcryptjs";
import { TOTP } from "otpauth";

export async function testAdmin(database) {
  const email = randomUUID() + "@example.invalid",
    password = randomUUID();
  const { id } = await database.adminUser.create({
    data: { email, passwordHash: await bcrypt.hash(password, 10) },
  });
  const client = (origin) => {
    assert.match(origin, /^http:\/\/127\.0\.0\.1:\d+$/);
    return request.newContext({
      baseURL: origin,
      extraHTTPHeaders: { origin, "x-forwarded-for": "2001:db8::" + email.slice(0, 4) },
      maxRedirects: 0,
    });
  };
  let otp;
  async function signIn(api, code = "") {
    const { csrfToken } = await (await api.get("/api/auth/csrf")).json();
    const res = await api.post("/api/auth/callback/credentials", {
      form: { csrfToken, email, password, code, json: "true" },
    });
    return res.status();
  }
  return {
    async enroll(origin) {
      const api = await client(origin);
      try {
        assert.equal(await signIn(api), 200);
        const res = await api.post("/api/admin/mfa", { data: { action: "start" } });
        assert.equal(res.status(), 200);
        const { seed, challenge } = await res.json();
        otp = new TOTP({ secret: seed });
        const confirm = await api.post("/api/admin/mfa", {
          data: { action: "confirm", challenge, password, code: otp.generate() },
        });
        assert.equal(confirm.status(), 204);
      } finally {
        await api.dispose();
      }
    },
    async verify(origin) {
      const api = await client(origin);
      try {
        assert.equal(
          await signIn(api),
          401,
          "Rollback allowed password-only access or login is unavailable"
        );
        assert.equal(await signIn(api, otp.generate({ timestamp: Date.now() + 30000 })), 200);
        assert.equal((await api.get("/api/admin/summary")).status(), 200);
      } finally {
        await api.dispose();
      }
    },
    async remove() {
      await database.adminUser.delete({ where: { id } });
    },
  };
}
