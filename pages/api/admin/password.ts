import bcrypt from "bcryptjs";
import { passwordError } from "@/lib/auth/password";
import prisma from "@/lib/prisma";
import { withAuth } from "@/lib/utils/authMiddleware";
import { checkRateLimit, loginRateLimit } from "@/lib/utils/rateLimit";

export const config = { api: { bodyParser: { sizeLimit: "4kb" } } };

export default withAuth(async (req, res, token) => {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return void res.status(405).end();
  }
  if (
    token.role !== "admin" ||
    typeof token.id !== "string" ||
    typeof token.adminUpdatedAt !== "number"
  ) {
    return void res.status(403).end();
  }

  // Use the actual request host so branch previews and local ports work too.
  const { origin, host } = req.headers;
  const site = req.headers["sec-fetch-site"];
  const local = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host ?? "");
  const sameOrigin = origin === `https://${host}` || (local && origin === `http://${host}`);
  if (!host || !sameOrigin || (site && site !== "same-origin")) {
    return void res.status(403).end();
  }
  if (req.headers["content-type"]?.split(";")[0].trim() !== "application/json") {
    return void res.status(415).end();
  }

  const { currentPassword, newPassword, confirmPassword } = req.body ?? {};
  const error = passwordError(currentPassword, newPassword, confirmPassword);
  if (error) return void res.status(400).json({ error });

  try {
    const allowed = await checkRateLimit(req, res, loginRateLimit);
    if (!allowed) return;

    const where = { id: token.id, role: "admin", updatedAt: new Date(token.adminUpdatedAt) };
    const admin = await prisma.adminUser.findUnique({ where, select: { passwordHash: true } });
    if (!admin) return void res.status(401).end();
    if (!(await bcrypt.compare(currentPassword, admin.passwordHash))) {
      return void res.status(400).json({ error: "Your current password is incorrect." });
    }

    // A concurrent change must win over an in-flight request using the old password.
    const passwordHash = await bcrypt.hash(newPassword, 12);
    const { count } = await prisma.adminUser.updateMany({ where, data: { passwordHash } });
    if (!count) return void res.status(401).end();
    res.status(204).end();
  } catch {
    res.status(503).json({ error: "Couldn’t change your password. Try again later." });
  }
});
