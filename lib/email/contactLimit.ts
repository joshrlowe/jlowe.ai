import type { NextApiRequest, NextApiResponse } from "next";
import { getClientIp, hashIp } from "@/lib/observability/ip";
import prisma from "@/lib/prisma";
import { checkRateLimit } from "@/lib/utils/rateLimit";

const limit = { keyPrefix: "portfolio-contact", maxRequests: 5, windowSeconds: 3600 };

export async function allowContact(req: NextApiRequest, res: NextApiResponse) {
  if (process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN) {
    return checkRateLimit(req, res, limit);
  }
  // Preview has Postgres but no Redis. Serialize reservations per visitor
  // across serverless instances without retaining messages or raw addresses.
  const key = { entityType: "Contact", entityId: hashIp(getClientIp(req)), action: "attempt" };
  try {
    const allowed = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${key.entityId}, 0))`;
      const since = new Date(Date.now() - limit.windowSeconds * 1000);
      const attempts = await tx.activityLog.count({ where: { ...key, createdAt: { gte: since } } });
      if (attempts >= limit.maxRequests) return false;
      await tx.activityLog.create({ data: key });
      return true;
    });
    if (allowed) return true;
    res.status(429).json({ error: "Too many messages. Please try again later." });
  } catch {
    res.status(503).json({ error: "Please try again later." });
  }
  return false;
}
