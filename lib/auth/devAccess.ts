export const DEV_HOST = "dev.jlowe.ai";

export function isPublicDevPath(pathname: string) {
  return (
    pathname === "/admin/login" ||
    pathname === "/api/health" ||
    pathname.startsWith("/api/auth") ||
    pathname.startsWith("/api/inngest") ||
    pathname.startsWith("/api/cron")
  );
}

export function devAccessDecision(args: {
  host: string;
  pathname: string;
  email?: string | null;
  role?: string | null;
  allowedEmail?: string | null;
}): "allow" | "login" {
  const host = args.host.split(":")[0]?.toLowerCase() ?? "";
  const isDev = host === DEV_HOST;
  const isProtectedAdmin =
    args.pathname.startsWith("/admin") && args.pathname !== "/admin/login";

  if (!isDev && !isProtectedAdmin) return "allow";
  if (isDev && isPublicDevPath(args.pathname)) return "allow";

  const email = args.email?.trim().toLowerCase() ?? "";
  if (!email) return "login";

  if (!isDev) return "allow";

  const allowed = args.allowedEmail?.trim().toLowerCase() ?? "";
  if (args.role === "admin" && allowed && email === allowed) return "allow";
  return "login";
}
