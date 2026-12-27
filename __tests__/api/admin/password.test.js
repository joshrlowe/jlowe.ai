import bcrypt from "bcryptjs";
import { getToken } from "next-auth/jwt";
import prisma from "@/lib/prisma";
import { checkRateLimit } from "@/lib/utils/rateLimit";
import changePassword from "@/pages/api/admin/password";

jest.mock("bcryptjs", () => ({ compare: jest.fn(), hash: jest.fn() }));
jest.mock("next-auth/jwt", () => ({ getToken: jest.fn() }));
jest.mock("@/lib/utils/rateLimit", () => ({
  ...jest.requireActual("@/lib/utils/rateLimit"),
  checkRateLimit: jest.fn(),
}));

const token = { id: "owner", role: "admin", adminUpdatedAt: Date.now() };
const headers = {
  host: "dev.jlowe.ai",
  origin: "https://dev.jlowe.ai",
  "sec-fetch-site": "same-origin",
  "content-type": "application/json; charset=utf-8",
};
const currentPassword = "old".repeat(6);
const newPassword = "new".repeat(5);
const body = { currentPassword, newPassword, confirmPassword: newPassword };
let res;

beforeEach(() => {
  getToken.mockResolvedValue(token);
  checkRateLimit.mockResolvedValue(true);
  prisma.adminUser.findUnique.mockResolvedValue({ passwordHash: "stored" });
  prisma.adminUser.updateMany.mockResolvedValue({ count: 1 });
  bcrypt.compare.mockResolvedValue(true);
  bcrypt.hash.mockResolvedValue("replacement");
  res = {
    setHeader: jest.fn(),
    status: jest.fn().mockReturnThis(),
    json: jest.fn(),
    end: jest.fn(),
  };
});

async function send(status, options = {}) {
  await changePassword({ method: "POST", headers, body, ...options }, res);
  expect(res.status).toHaveBeenCalledWith(status);
}

test("updates only the signed-in admin and never returns or saves plaintext", async () => {
  await send(204, { body: { ...body, id: "other", email: "other@example.test" } });
  const where = { id: token.id, role: "admin", updatedAt: new Date(token.adminUpdatedAt) };
  expect(checkRateLimit).toHaveBeenCalledWith(expect.anything(), res, {
    maxRequests: 5,
    windowSeconds: 60,
    keyPrefix: "login",
    databaseFallback: "Login",
  });
  expect(prisma.adminUser.findUnique).toHaveBeenCalledWith({
    where,
    select: { passwordHash: true },
  });
  expect(bcrypt.compare).toHaveBeenCalledWith(currentPassword, "stored");
  expect(bcrypt.hash).toHaveBeenCalledWith(newPassword, 12);
  expect(prisma.adminUser.updateMany).toHaveBeenCalledWith({
    where,
    data: { passwordHash: "replacement" },
  });
  expect(res.setHeader).toHaveBeenCalledWith("Cache-Control", "no-store");
  expect(res.end).toHaveBeenCalledWith();
  expect(res.json).not.toHaveBeenCalled();
});

test.each([
  [null, 401],
  [{ ...token, role: "reader" }, 403],
  [{ ...token, id: null }, 403],
  [{ ...token, adminUpdatedAt: null }, 403],
])("requires an authenticated, versioned admin session", async (session, status) => {
  getToken.mockResolvedValue(session);
  await send(status);
  expect(checkRateLimit).not.toHaveBeenCalled();
});

test("rejects GET without touching credentials", async () => {
  await send(405, { method: "GET" });
  expect(res.setHeader).toHaveBeenCalledWith("Allow", "POST");
  expect(checkRateLimit).not.toHaveBeenCalled();
});

test.each([
  [{ host: undefined }, 403],
  [{ origin: undefined }, 403],
  [{ origin: "http://dev.jlowe.ai" }, 403],
  [{ origin: "https://other.example.test" }, 403],
  [{ "sec-fetch-site": "same-site" }, 403],
  [{ "content-type": "text/plain" }, 415],
  [{ "content-type": undefined }, 415],
])("rejects cross-origin or non-JSON requests (%p)", async (extra, status) => {
  await send(status, { headers: { ...headers, ...extra } });
  expect(checkRateLimit).not.toHaveBeenCalled();
});

test("allows local HTTP and an exact 72-byte Unicode password without fetch metadata", async () => {
  const value = "🌊".repeat(18);
  await send(204, {
    headers: {
      host: "localhost:3000",
      origin: "http://localhost:3000",
      "content-type": "application/json",
    },
    body: { currentPassword, newPassword: value, confirmPassword: value },
  });
  expect(bcrypt.hash).toHaveBeenCalledWith(value, 12);
});

test.each([
  [null, /current password/],
  [{ ...body, currentPassword: "" }, /current password/],
  [{ ...body, newPassword: [] }, /at least/],
  [{ ...body, newPassword: "🌊".repeat(14) }, /at least/],
  [{ ...body, newPassword: "🌊".repeat(18) + "a" }, /72 bytes/],
  [{ ...body, newPassword: " ".repeat(15) }, /different/],
  [{ ...body, newPassword: currentPassword }, /different/],
  [{ ...body, currentPassword: "x".repeat(73), newPassword: "x".repeat(72) }, /different/],
  [{ ...body, confirmPassword: undefined }, /match/],
])("validates the entire password before verification", async (input, message) => {
  await send(400, { body: input });
  expect(res.json).toHaveBeenCalledWith({ error: expect.stringMatching(message) });
  expect(bcrypt.compare).not.toHaveBeenCalled();
  expect(prisma.adminUser.updateMany).not.toHaveBeenCalled();
});

test("does not check passwords after exhausting the login quota", async () => {
  checkRateLimit.mockImplementationOnce(async (_req, response) => {
    response.status(429).end();
    return false;
  });
  await send(429);
  expect(prisma.adminUser.findUnique).not.toHaveBeenCalled();
  expect(bcrypt.compare).not.toHaveBeenCalled();
});

test("rejects an incorrect current password without writing", async () => {
  bcrypt.compare.mockResolvedValue(false);
  await send(400);
  expect(res.json).toHaveBeenCalledWith({
    error: expect.stringMatching(/current password is incorrect/),
  });
  expect(bcrypt.hash).not.toHaveBeenCalled();
  expect(prisma.adminUser.updateMany).not.toHaveBeenCalled();
});

test("rejects a session revoked before or during verification", async () => {
  prisma.adminUser.findUnique.mockResolvedValueOnce(null);
  await send(401);
  expect(bcrypt.compare).not.toHaveBeenCalled();
  res.status.mockClear();
  prisma.adminUser.updateMany.mockResolvedValueOnce({ count: 0 });
  await send(401);
  expect(res.status).not.toHaveBeenCalledWith(204);
});

test("does not expose internal failures", async () => {
  prisma.adminUser.updateMany.mockRejectedValueOnce(new Error("private details"));
  await send(503);
  expect(res.json).toHaveBeenCalledWith({
    error: "Couldn’t change your password. Try again later.",
  });
});
