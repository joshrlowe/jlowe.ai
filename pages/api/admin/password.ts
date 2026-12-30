import {securityRequest} from "@/lib/auth/securityRequest";
import bcrypt from "bcryptjs";
import { passwordError } from "@/lib/auth/password";
import prisma from "@/lib/prisma";
import { withAuth } from "@/lib/utils/authMiddleware";
import { checkRateLimit, loginRateLimit } from "@/lib/utils/rateLimit";

export const config = { api: { bodyParser: { sizeLimit: "4kb" } } };

export default withAuth(async (req, res, token) => {
  if (!securityRequest(req,res)) return;
  if (
    token.role !== "admin" ||
    typeof token.id !== "string" ||
    typeof token.adminUpdatedAt !== "number"
  ) {
    return void res.status(403).end();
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
