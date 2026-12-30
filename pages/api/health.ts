import type { NextApiRequest, NextApiResponse } from "next";
import prisma from "@/lib/prisma";

// Liveness alone misses a broken database or an unapplied authentication migration.
export default async function health(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return void res.status(405).end();
  }
  try {
    await prisma.$queryRaw`SELECT EXISTS(SELECT id FROM projects), EXISTS(SELECT "adminId" FROM admin_mfa)`;
    res.status(200).json({ ok: true });
  } catch {
    res.status(503).json({ ok: false });
  }
}
