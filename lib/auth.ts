import type { GetServerSidePropsContext, GetServerSidePropsResult } from "next";
import type { IncomingMessage } from "http";
import { getAdminToken } from "./auth/adminToken";

/**
 * Require authentication - redirect if not logged in.
 * Use this in getServerSideProps for protected pages.
 */
export async function requireAuth(
  context: GetServerSidePropsContext
): Promise<GetServerSidePropsResult<Record<string, unknown>>> {
  if (!(await getAdminToken(context.req))) {
    return { redirect: { destination: "/admin/login", permanent: false } };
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
