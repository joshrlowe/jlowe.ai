// Edge-compatible. Never fall back to the production key on a hosted preview.
export function sessionSecret() {
  if (process.env.VERCEL_ENV === "preview" || process.env.VERCEL_ENV === "development") {
    const secret = process.env.NONPROD_AUTH_SECRET;
    if (!secret || secret === process.env.NEXTAUTH_SECRET) {
      throw new Error("Configure a separate NONPROD_AUTH_SECRET");
    }
    return secret;
  }
  return process.env.NEXTAUTH_SECRET;
}
