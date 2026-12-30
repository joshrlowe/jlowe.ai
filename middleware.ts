import { getToken } from "next-auth/jwt";
import { NextResponse, type NextRequest } from "next/server";
import { devAccessDecision } from "@/lib/auth/devAccess";
import { sessionSecret } from "@/lib/auth/sessionSecret";

export default async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const token = await getToken({
    req,
    secret: sessionSecret(),
  });

  const decision = devAccessDecision({
    host: req.nextUrl.hostname,
    pathname,
    email: typeof token?.email === "string" ? token.email : null,
    role: typeof token?.role === "string" ? token.role : null,
    allowedEmail: process.env.DEV_ACCESS_EMAIL,
  });

  if (decision === "login") {
    const login = new URL("/admin/login", req.url);
    if (pathname !== "/admin/login") {
      login.searchParams.set("callbackUrl", pathname);
    }
    return NextResponse.redirect(login);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|images/|sw.js|manifest.json|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|pdf|txt|xml)$).*)",
  ],
};
