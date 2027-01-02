import type { JWT } from "next-auth/jwt";

// Production enforcement is a separate rollout after recovery is confirmed.
export function needsEnrollment(token: JWT) {
  const required =
    process.env.ADMIN_MFA_REQUIRED === "true" ||
    (process.env.VERCEL_ENV === "preview" && process.env.VERCEL_GIT_COMMIT_REF === "dev");
  return required && !(typeof token.factorVerifiedAt === "number" && token.factorVerifiedAt > 0);
}
