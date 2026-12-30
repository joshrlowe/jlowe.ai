import { randomBytes } from "node:crypto";
import { TOTP } from "otpauth";
import bcrypt from "bcryptjs";
import { getToken } from "next-auth/jwt";
import prisma from "@/lib/prisma";
import { checkRateLimit } from "@/lib/utils/rateLimit";
import { verifyFactor, factorUpdate, startEnrollment, finishEnrollment } from "@/lib/auth/mfa";
import handler from "@/pages/api/admin/mfa";
import recover from "@/pages/api/auth/recover";
import { authOptions } from "@/pages/api/auth/[...nextauth]";
import { sessionSecret } from "@/lib/auth/sessionSecret";

jest.mock("next-auth/jwt", () => ({ getToken: jest.fn() }));
jest.mock("next-auth/providers/credentials", () => (options) => options);
jest.mock("next-auth", () => jest.fn());
jest.mock("bcryptjs", () => ({ hash: jest.fn(), compare: jest.fn() }));
jest.mock("@/lib/utils/rateLimit", () => ({
  ...jest.requireActual("@/lib/utils/rateLimit"),
  checkRateLimit: jest.fn(),
}));

const { authorize } = authOptions.providers[0];
const id = "tester",
  email = "tester@example.test",
  version = Date.now();
const token = { id, email, role: "admin", adminUpdatedAt: version };
const password = randomBytes(22).toString("hex");
const user = { id, email, role: "admin", updatedAt: new Date(version), passwordHash: "fixture" };
const headers = {
  host: "localhost:3000",
  origin: "http://localhost:3000",
  "content-type": "application/json",
};
let response, challenge, otp, code, backup, mfa;
const oldEnv = process.env;
beforeEach(() => {
  process.env = { ...oldEnv, ADMIN_MFA_KEY: randomBytes(32).toString("hex") };
  jest.spyOn(Date, "now").mockReturnValue(version);
  getToken.mockResolvedValue(token);
  checkRateLimit.mockResolvedValue(true);
  bcrypt.compare.mockResolvedValue(true);
  bcrypt.hash.mockResolvedValue("replacement");
  prisma.adminUser.findUnique.mockResolvedValue(user);
  prisma.adminUser.updateMany.mockResolvedValue({ count: 1 });
  prisma.adminMfa.updateMany.mockResolvedValue({ count: 1 });
  const setup = startEnrollment(id, version, email, headers.host);
  challenge = setup.challenge;
  backup = setup.codes[0];
  otp = new TOTP({ secret: setup.seed });
  code = otp.generate();
  mfa = { adminId: id, ...finishEnrollment(id, version, challenge, code) };
});
afterEach(() => {
  process.env = oldEnv;
});
async function post(body, status, route = handler, extra = {}) {
  response = {
    status: jest.fn().mockReturnThis(),
    setHeader: jest.fn(),
    json: jest.fn(),
    end: jest.fn(),
  };
  await route({ method: "POST", headers, body, ...extra }, response);
  if (status) expect(response.status).toHaveBeenCalledWith(status);
  return response.json.mock.calls[0]?.[0];
}
const confirm = () => ({ action: "confirm", code, challenge, password });
const reset = () => ({
  email,
  code: otp.generate(),
  backup,
  newPassword: password,
  confirmation: password,
});

test("nonproduction must have its own session key", () => {
  process.env.VERCEL_ENV = "preview";
  delete process.env.NONPROD_AUTH_SECRET;
  expect(() => sessionSecret()).toThrow(/separate/);
  process.env.NONPROD_AUTH_SECRET = process.env.NEXTAUTH_SECRET;
  expect(() => sessionSecret()).toThrow(/separate/);
  process.env.VERCEL_ENV = "development";
  process.env.NONPROD_AUTH_SECRET = randomBytes(32).toString("hex");
  expect(sessionSecret()).toBe(process.env.NONPROD_AUTH_SECRET);
});
test("setup is bound to one user and session version, has an expiry, and never stores raw codes", () => {
  const setup = startEnrollment(id, version, email, headers.host);
  expect(setup.codes).toHaveLength(8);
  expect(mfa.recoveryHashes).not.toContain(backup);
  expect(mfa.encryptedSeed).not.toContain(otp.secret.base32);
  expect(finishEnrollment("someone", version, challenge, code)).toBeNull();
  expect(finishEnrollment(id, version + 1, challenge, code)).toBeNull();
  expect(finishEnrollment(id, version, challenge, "bad")).toBeNull();
  Date.now.mockReturnValue(version + 600001);
  expect(finishEnrollment(id, version, challenge, code)).toBeNull();
});
test("an invalid or reused encryption key prevents enrollment", async () => {
  for (const key of [
    "",
    "broken",
    process.env.NEXTAUTH_SECRET,
    (process.env.NONPROD_AUTH_SECRET = randomBytes(32).toString("hex")),
  ]) {
    process.env.ADMIN_MFA_KEY = key;
    await post({ action: "start" }, 503);
  }
});
test("an accepted step is consumed only once, even across concurrent requests", async () => {
  expect(await verifyFactor(mfa, code)).toBe(false);
  Date.now.mockReturnValue(version + 30000);
  expect(factorUpdate(mfa, "00000")).toBeNull();
  expect(factorUpdate(mfa, otp.generate({ timestamp: version - 120000 }), backup)).toBeNull();
  expect(await verifyFactor(mfa, otp.generate())).toBe(true);
  expect(prisma.adminMfa.updateMany).toHaveBeenCalledWith(
    expect.objectContaining({ data: { lastStep: mfa.lastStep + 1 } })
  );
  prisma.adminMfa.updateMany.mockResolvedValue({ count: 0 });
  expect(await verifyFactor(mfa, otp.generate())).toBe(false);
});
test("a backup code removes exactly one hash, with a compare-and-swap", async () => {
  expect(await verifyFactor(mfa, backup)).toBe(true);
  const { where, data } = prisma.adminMfa.updateMany.mock.calls[0][0];
  expect(where.recoveryHashes.equals).toEqual(mfa.recoveryHashes);
  expect(data.recoveryHashes).toHaveLength(7);
  expect(await verifyFactor({ ...mfa, ...data }, backup)).toBe(false);
});
test("login requires a proof and pins its time to the server-issued token", async () => {
  prisma.adminUser.findUnique.mockResolvedValue({ ...user, mfa });
  const input = { email, password };
  await expect(authorize(input)).rejects.toThrow(/authenticator/);
  await expect(authorize({ ...input, code })).rejects.toThrow(/previously used/);
  Date.now.mockReturnValue(version + 30000);
  const signedIn = await authorize({ ...input, code: otp.generate() });
  const jwt = await authOptions.callbacks.jwt({ token: {}, user: signedIn });
  expect(jwt.factorVerifiedAt).toBe(version + 30000);
  expect(jwt).not.toHaveProperty("mfa");
  prisma.adminUser.findUnique.mockRejectedValueOnce(new Error("private diagnostic"));
  await expect(authorize(input)).rejects.toThrow("Sign-in temporarily unavailable.");
});
test("status, enrollment and account version update", async () => {
  expect(await post({ action: "status" })).toEqual({ enabled: false });
  const start = await post({ action: "start" });
  expect(start.uri.startsWith("otpauth://totp/")).toBe(true);
  expect(response.setHeader).toHaveBeenCalledWith("Cache-Control", "no-store");
  await post(confirm(), 204);
  expect(prisma.adminUser.updateMany).toHaveBeenCalledWith({
    where: { id, role: "admin", updatedAt: user.updatedAt },
    data: { updatedAt: expect.any(Date) },
  });
  expect(prisma.adminMfa.upsert).toHaveBeenCalledTimes(1);
});
test("replacing a device requires a recent factor", async () => {
  prisma.adminUser.findUnique.mockResolvedValue({ ...user, mfa });
  await post({ action: "start" }, 403);
  getToken.mockResolvedValue({ ...token, factorVerifiedAt: version - 300001 });
  await post(confirm(), 403);
  getToken.mockResolvedValue({ ...token, factorVerifiedAt: version });
  await post(confirm(), 204);
});
test("guards against bad requests, stale sessions, concurrent changes and invalid credentials", async () => {
  await post(null, 405, handler, { method: "GET" });
  for (const override of [{ role: "reader" }, { id: null }, { adminUpdatedAt: null }]) {
    getToken.mockResolvedValueOnce({ ...token, ...override });
    await post(confirm(), 403);
  }
  await post(null, 400);
  for (const key of ["password", "code", "challenge"])
    await post({ ...confirm(), [key]: null }, 400);
  prisma.adminUser.findUnique.mockResolvedValueOnce(null);
  await post(confirm(), 401);
  checkRateLimit.mockResolvedValueOnce(false);
  await post(confirm());
  expect(response.end).not.toHaveBeenCalled();
  await post({ ...confirm(), challenge: "tamper" }, 400);
  bcrypt.compare.mockResolvedValueOnce(false);
  await post(confirm(), 400);
  prisma.adminUser.updateMany.mockResolvedValueOnce({ count: 0 });
  await post(confirm(), 401);
  expect(prisma.adminMfa.upsert).not.toHaveBeenCalled();
});
test("reset needs both independent proofs and consumes them in the password transaction", async () => {
  Date.now.mockReturnValue(version + 30000);
  prisma.adminUser.findUnique.mockResolvedValue({ ...user, mfa });
  bcrypt.compare.mockResolvedValue(false);
  await post(reset(), 204, recover);
  expect(prisma.adminMfa.updateMany.mock.calls[0][0].data.recoveryHashes).toHaveLength(7);
  expect(prisma.adminUser.updateMany.mock.calls[0][0].data).toEqual({
    passwordHash: "replacement",
  });
  prisma.adminUser.updateMany.mockResolvedValueOnce({ count: 0 });
  await post(reset(), 400, recover);
  prisma.adminMfa.updateMany.mockResolvedValueOnce({ count: 0 });
  await post(reset(), 503, recover);
});
test("reset gives uniform responses for unknown, unenrolled or invalid accounts", async () => {
  Date.now.mockReturnValue(version + 30000);
  await post(reset(), 403, recover, { headers: { ...headers, origin: "https://other.test" } });
  await post(null, 400, recover);
  for (const field of ["email", "code", "backup"])
    await post({ ...reset(), [field]: null }, 400, recover);
  await post({ ...reset(), backup: " " }, 400, recover);
  checkRateLimit.mockResolvedValueOnce(false);
  await post(reset(), null, recover);
  expect(prisma.adminUser.findUnique).not.toHaveBeenCalled();
  const generic = await post(reset(), 400, recover);
  for (const account of [null, { ...user, mfa, role: "reader" }]) {
    prisma.adminUser.findUnique.mockResolvedValueOnce(account);
    expect(await post(reset(), 400, recover)).toEqual(generic);
  }
  prisma.adminUser.findUnique.mockResolvedValue({ ...user, mfa });
  expect(await post({ ...reset(), backup: "wrong" }, 400, recover)).toEqual(generic);
  expect(await post({ ...reset(), code: "invalid" }, 400, recover)).toEqual(generic);
  await post(reset(), 400, recover);
  expect(prisma.adminUser.updateMany).not.toHaveBeenCalled();
});
