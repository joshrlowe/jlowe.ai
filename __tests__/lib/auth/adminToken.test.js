import { decode } from "next-auth/jwt";
import { decodeAdminToken } from "@/lib/auth/adminToken";
import prisma from "@/lib/prisma";

jest.mock("next-auth/jwt", () => ({ decode: jest.fn() }));

const admin = { email: "example@example.test", role: "admin", updatedAt: new Date() };
const token = {
  id: "sample",
  email: admin.email,
  role: admin.role,
  adminUpdatedAt: admin.updatedAt.getTime(),
};
const params = { token: "session", secret: "fixture" };

test("only the current account version is accepted, even with a recently refreshed JWT", async () => {
  decode.mockResolvedValue(token);
  prisma.adminUser.findUnique.mockResolvedValueOnce(admin);
  await expect(decodeAdminToken(params)).resolves.toBe(token);
  expect(decode).toHaveBeenCalledWith(params);
  expect(prisma.adminUser.findUnique).toHaveBeenCalledWith({
    where: { id: token.id },
    select: { updatedAt: true, role: true, email: true },
  });

  decode.mockResolvedValue({ ...token, iat: Date.now() });
  prisma.adminUser.findUnique.mockResolvedValueOnce({
    ...admin,
    updatedAt: new Date(token.adminUpdatedAt + 1),
  });
  await expect(decodeAdminToken(params)).resolves.toBeNull();
});

test.each([null, {}, { ...token, role: "former" }])(
  "rejects an invalid token before lookup",
  async (payload) => {
    decode.mockResolvedValue(payload);
    await expect(decodeAdminToken(params)).resolves.toBeNull();
    expect(prisma.adminUser.findUnique).not.toHaveBeenCalled();
  }
);

test.each([
  [token, null],
  [token, { ...admin, role: "former" }],
  [token, { ...admin, email: "other@example.test" }],
  [{ ...token, adminUpdatedAt: undefined }, admin],
])("rejects removed or changed accounts and unversioned sessions", async (payload, record) => {
  decode.mockResolvedValue(payload);
  prisma.adminUser.findUnique.mockResolvedValueOnce(record);
  await expect(decodeAdminToken(params)).resolves.toBeNull();
});
