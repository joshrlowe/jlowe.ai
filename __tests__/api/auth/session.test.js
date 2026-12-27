import bcrypt from "bcryptjs";
import prisma from "@/lib/prisma";
import { authOptions } from "@/pages/api/auth/[...nextauth]";

jest.mock("bcryptjs", () => ({ compare: jest.fn() }));
jest.mock("next-auth/providers/credentials", () => (options) => options);
jest.mock("next-auth", () => jest.fn());

const { authorize } = authOptions.providers[0];
const { jwt, session } = authOptions.callbacks;
const account = { id: "sample-editor", email: "editor@example.test", role: "admin" };
const stored = { ...account, passwordHash: "mock-only" };
const input = { email: account.email, password: "mock-input" };

beforeEach(() => {
  for (const method of ["log", "warn", "error"])
    jest.spyOn(console, method).mockImplementation(() => {});
});

test("empty submissions are rejected without a database lookup", async () => {
  await expect(authorize({ email: account.email })).rejects.toThrow("Email and password required");
  expect(prisma.adminUser.findUnique).not.toHaveBeenCalled();
  expect(bcrypt.compare).not.toHaveBeenCalled();
});

test("unknown accounts and invalid login details produce the same public error", async () => {
  prisma.adminUser.findUnique.mockResolvedValueOnce(null).mockResolvedValueOnce(stored);
  bcrypt.compare.mockResolvedValue(false);
  await expect(authorize(input)).rejects.toThrow("Invalid email or password");
  await expect(authorize(input)).rejects.toThrow("Invalid email or password");
  expect(bcrypt.compare).toHaveBeenCalledTimes(1);
});

test("successful sign-in carries only public identity fields into the token and session", async () => {
  prisma.adminUser.findUnique.mockResolvedValueOnce(stored);
  bcrypt.compare.mockResolvedValue(true);
  const user = await authorize(input);
  expect(user).toEqual(account);
  expect(bcrypt.compare).toHaveBeenCalledWith(input.password, stored.passwordHash);
  const token = await jwt({ token: {}, user });
  expect(token).toEqual(account);
  expect(await jwt({ token })).toEqual(account);
  expect(await session({ session: { user: { email: account.email } }, token })).toEqual({
    user: account,
  });
  expect(await session({ session: {}, token })).toEqual({});
});
