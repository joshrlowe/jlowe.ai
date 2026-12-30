import type { NextApiRequest, NextApiResponse } from "next";
import NextAuthModule from "next-auth";
import type { NextAuthOptions } from "next-auth";
import CredentialsModule from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import prisma from "../../../lib/prisma";
import { checkRateLimit, loginRateLimit } from "../../../lib/utils/rateLimit";
import { decodeAdminToken } from "@/lib/auth/adminToken";
import { sessionSecret } from "@/lib/auth/sessionSecret";
import { verifyFactor } from "@/lib/auth/mfa";

// Handle next-auth ESM/CJS interop - webpack bundling may export as { default: fn }
const NextAuth =
  typeof NextAuthModule === "function"
    ? NextAuthModule
    : (NextAuthModule as unknown as { default: typeof NextAuthModule }).default;

const CredentialsProvider =
  typeof CredentialsModule === "function"
    ? CredentialsModule
    : (CredentialsModule as unknown as { default: typeof CredentialsModule }).default;

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        email: { label: "Email", type: "email" },
        password: { label: "Password", type: "password" },
        code: { label: "Authenticator or recovery code", type: "text" },
      },
      async authorize(credentials) {
        try {
          if (!credentials?.email || !credentials?.password) {
            console.log("[Auth] Missing credentials");
            throw new Error("Email and password required");
          }

          const user = await prisma.adminUser.findUnique({
            where: { email: credentials.email },
            include: { mfa: true },
          });

          if (!user) {
            console.warn("[Auth] Login failed: unknown user");
            throw new Error("Invalid email or password");
          }

          const isPasswordValid = await bcrypt.compare(credentials.password, user.passwordHash);

          if (!isPasswordValid || user.role !== "admin") {
            console.warn("[Auth] Login failed: invalid password");
            throw new Error("Invalid email or password");
          }

          if (user.mfa) {
            if (!credentials.code) throw new Error("Enter your authenticator or recovery code.");
            if (!(await verifyFactor(user.mfa, credentials.code.trim()))) {
              throw new Error("Invalid or previously used code. Try a fresh code.");
            }
          }
          return {
            id: user.id,
            email: user.email,
            role: user.role,
            adminUpdatedAt: user.updatedAt.getTime(),
            ...(user.mfa && { factorVerifiedAt: Date.now() }),
          };
        } catch (error) {
          if (
            error instanceof Error &&
            [
              "Email and password required",
              "Invalid email or password",
              "Enter your authenticator or recovery code.",
              "Invalid or previously used code. Try a fresh code.",
            ].includes(error.message)
          )
            throw error;
          throw new Error("Sign-in temporarily unavailable.");
        }
      },
    }),
  ],
  jwt: { decode: decodeAdminToken },
  session: {
    strategy: "jwt",
    maxAge: 60 * 60, // 1 hour in seconds
  },
  pages: {
    signIn: "/admin/login",
  },
  callbacks: {
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.email = user.email;
        token.role = (user as unknown as { role: string }).role;
        if ("adminUpdatedAt" in user) token.adminUpdatedAt = user.adminUpdatedAt;
        if ("factorVerifiedAt" in user) token.factorVerifiedAt = user.factorVerifiedAt;
      }
      return token;
    },
    async session({ session, token }) {
      if (session.user) {
        (session.user as unknown as { id: unknown }).id = token.id;
        (session.user as unknown as { role: unknown }).role = token.role;
      }
      return session;
    },
  },
  secret: sessionSecret(),
};

export default async function auth(req: NextApiRequest, res: NextApiResponse): Promise<void> {
  // POST /api/auth/callback/credentials is the password-check endpoint. Rate
  // limit it (by IP) so the single admin account can't be password-sprayed.
  const isCredentialsCallback =
    req.method === "POST" &&
    Array.isArray(req.query.nextauth) &&
    req.query.nextauth[0] === "callback" &&
    req.query.nextauth[1] === "credentials";

  if (isCredentialsCallback) {
    const allowed = await checkRateLimit(req, res, loginRateLimit);
    if (!allowed) return; // checkRateLimit already sent the response
  }

  return NextAuth(req, res, authOptions);
}
