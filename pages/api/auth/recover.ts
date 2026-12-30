import type { NextApiRequest, NextApiResponse } from "next";
import bcrypt from "bcryptjs";
import { newPasswordError } from "@/lib/auth/password";
import { factorUpdate } from "@/lib/auth/mfa";
import { securityRequest } from "@/lib/auth/securityRequest";
import prisma from "@/lib/prisma";
import { checkRateLimit, loginRateLimit } from "@/lib/utils/rateLimit";

export const config = { api: { bodyParser: { sizeLimit: "4kb" } } };

export default async function recover(req: NextApiRequest, res: NextApiResponse) {
  if (!securityRequest(req, res)) return;
  const { email, code, backup, newPassword, confirmation } = req.body ?? {};
  const error = newPasswordError(newPassword, confirmation);
  if (error) return void res.status(400).json({ error });
  const reject = () =>
    res
      .status(400)
      .json({ error: "Check the email, authenticator code and unused recovery code." });
  if (
    typeof email !== "string" ||
    typeof code !== "string" ||
    typeof backup !== "string" ||
    !backup.trim()
  )
    return reject();
  try {
    if (!(await checkRateLimit(req, res, loginRateLimit))) return;
    const user = await prisma.adminUser.findUnique({ where: { email }, include: { mfa: true } });
    if (!user?.mfa || user.role !== "admin") return reject();
    const update = factorUpdate(user.mfa, code.trim(), backup);
    if (!update) return reject();
    if (await bcrypt.compare(newPassword, user.passwordHash))
      return void res.status(400).json({ error: "Choose a different password." });
    const passwordHash = await bcrypt.hash(newPassword, 12);
    // Lock the same account first as enrollment does. A race must roll back both writes.
    const saved = await prisma.$transaction(async (tx) => {
      const changed = await tx.adminUser.updateMany({
        where: { id: user.id, role: "admin", updatedAt: user.updatedAt },
        data: { passwordHash },
      });
      if (!changed.count) return false;
      const consumed = await tx.adminMfa.updateMany(update);
      if (!consumed.count) throw new Error("Stale challenge");
      return true;
    });
    if (!saved) return reject();
    res.status(204).end();
  } catch {
    res.status(503).json({ error: "Recovery unavailable. Try again with a fresh code." });
  }
}
