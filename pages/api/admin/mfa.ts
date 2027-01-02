import bcrypt from "bcryptjs";
import { finishEnrollment, startEnrollment } from "@/lib/auth/mfa";
import { securityRequest } from "@/lib/auth/securityRequest";
import prisma from "@/lib/prisma";
import { withAuth } from "@/lib/utils/authMiddleware";
import { checkRateLimit, loginRateLimit } from "@/lib/utils/rateLimit";

export const config = { api: { bodyParser: { sizeLimit: "4kb" } } };

export default withAuth(
  async (req, res, token) => {
    if (!securityRequest(req, res)) return;
    const { id, adminUpdatedAt: version, factorVerifiedAt } = token;
    if (token.role !== "admin" || typeof id !== "string" || typeof version !== "number")
      return void res.status(403).end();
    const { action, password, code, challenge } = req.body ?? {};
    const where = { id, role: "admin", updatedAt: new Date(version) };
    try {
      const user = await prisma.adminUser.findUnique({
        where,
        select: { email: true, passwordHash: true, mfa: { select: { adminId: true } } },
      });
      if (!user) return void res.status(401).end();
      if (action === "status") return void res.json({ enabled: !!user.mfa });
      // A session refresh never extends the window for replacing an existing device.
      if (
        user.mfa &&
        (typeof factorVerifiedAt !== "number" || Date.now() - factorVerifiedAt > 300000)
      ) {
        return void res
          .status(403)
          .json({
            error: "Sign out and sign in again with your second factor before replacing it.",
          });
      }
      if (action === "start") {
        return void res.json(startEnrollment(id, version, user.email, req.headers.host!));
      }
      if (
        action !== "confirm" ||
        typeof password !== "string" ||
        typeof code !== "string" ||
        typeof challenge !== "string"
      )
        return void res.status(400).end();
      if (!(await checkRateLimit(req, res, loginRateLimit))) return;
      const factor = finishEnrollment(id, version, challenge, code);
      if (!factor || !(await bcrypt.compare(password, user.passwordHash))) {
        return void res
          .status(400)
          .json({ error: "Check your password and code. Restart setup if it has expired." });
      }
      const saved = await prisma.$transaction(async (tx) => {
        const changed = await tx.adminUser.updateMany({ where, data: { updatedAt: new Date() } });
        if (!changed.count) return false;
        await tx.adminMfa.upsert({
          where: { adminId: id },
          create: { adminId: id, ...factor },
          update: factor,
        });
        return true;
      });
      res.status(saved ? 204 : 401).end();
    } catch {
      res.status(503).json({ error: "Authenticator setup is temporarily unavailable." });
    }
  },
  { enrollment: true }
);
