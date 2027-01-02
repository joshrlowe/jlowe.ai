import type { GetServerSidePropsContext, GetServerSidePropsResult } from "next";
import type { IncomingMessage } from "http";
import { needsEnrollment } from "./auth/mfaPolicy";
import { getAdminToken, getEnrollmentToken } from "./auth/adminToken";

/**
 * Require authentication - redirect if not logged in.
 * Use this in getServerSideProps for protected pages.
 */
export async function requireAuth(
  context: GetServerSidePropsContext,
  options?: { enrollmentScreen: true }
): Promise<GetServerSidePropsResult<Record<string, unknown>>> {
  const token = await getEnrollmentToken(context.req);
  if (!token) {
    return { redirect: { destination: "/admin/login", permanent: false } };
  }
  if (needsEnrollment(token)) {
    return options?.enrollmentScreen
      ? { props: { enrollmentOnly: true } }
      : { redirect: { destination: "/admin/dashboard", permanent: false } };
  }
  return { props: {} };
}

interface AdminSession {
  user: {
    id: unknown;
    email: string | null | undefined;
    role: unknown;
  };
}

/**
 * Get the current admin session on the server side.
 * Use this in API routes and server-side page components.
 */
export async function getAdminSession(
  req: IncomingMessage & { cookies: Partial<Record<string, string>> },
  _res: unknown
): Promise<AdminSession | null> {
  const token = await getAdminToken(req);

  if (!token) {
    return null;
  }

  return {
    user: {
      id: token.id,
      email: token.email,
      role: token.role,
    },
  };
}
