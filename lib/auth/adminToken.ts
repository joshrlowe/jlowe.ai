import { decode, getToken, type GetTokenParams, type JWTDecodeParams } from "next-auth/jwt";
import { getConfigValue } from "../config";
import prisma from "../prisma";

// Server only. The edge middleware cannot check for a password change in Postgres.
// Use the account version captured at sign-in, never the JWT's rolling issue time.
export async function decodeAdminToken(params: JWTDecodeParams) {
  const token = await decode(params);
  if (typeof token?.id !== "string" || token.role !== "admin") return null;

  const admin = await prisma.adminUser.findUnique({
    where: { id: token.id },
    select: { updatedAt: true, role: true, email: true },
  });
  if (
    !admin ||
    admin.role !== "admin" ||
    admin.email !== token.email ||
    admin.updatedAt.getTime() !== token.adminUpdatedAt
  )
    return null;

  return token;
}

export function getAdminToken(req: GetTokenParams["req"]) {
  return getToken({
    req,
    secret: getConfigValue("nextAuthSecret"),
    decode: decodeAdminToken,
  });
}
