import type { NextApiRequest, NextApiResponse } from "next";
import { getClientIp, hashIp } from "../observability/ip";
import prisma from "../prisma";

interface RateLimitConfig {
  maxRequests: number;
  windowSeconds: number;
  keyPrefix?: string;
  databaseFallback?: "Login" | "Contact";
}

// Every attempt to verify a login password draws from the same quota.
export const loginRateLimit: RateLimitConfig = {
  maxRequests: 5,
  windowSeconds: 60,
  keyPrefix: "login",
  databaseFallback: "Login",
};

function deny(res: NextApiResponse): false {
  res.status(429).json({ error: "Too many requests. Please try again later." });
  return false;
}

function isVercelRuntime(): boolean {
  return process.env.VERCEL_ENV === "production" || process.env.VERCEL_ENV === "preview";
}

// Share the counter across serverless instances when Redis isn't configured.
// Separate login and contact quotas without storing IP addresses or messages.
async function reserveAttempt(
  req: NextApiRequest,
  res: NextApiResponse,
  config: RateLimitConfig,
  entityType: "Login" | "Contact"
) {
  const key = { entityType, entityId: hashIp(getClientIp(req)), action: "attempt" };
  try {
    const allowed = await prisma.$transaction(async (tx) => {
      const lockKey = entityType === "Contact" ? key.entityId : "login-" + key.entityId;
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`;
      const since = new Date(Date.now() - config.windowSeconds * 1000);
      const attempts = await tx.activityLog.count({ where: { ...key, createdAt: { gte: since } } });
      if (attempts >= config.maxRequests) return false;
      await tx.activityLog.create({ data: key });
      return true;
    });
    return allowed || deny(res);
  } catch {
    res.status(503).json({ error: "Please try again later." });
    return false;
  }
}

export async function checkRateLimit(
  req: NextApiRequest,
  res: NextApiResponse,
  config: RateLimitConfig
): Promise<boolean> {
  if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) {
    if (config.databaseFallback) return reserveAttempt(req, res, config, config.databaseFallback);
    return isVercelRuntime() ? deny(res) : true;
  }
  try {
    const { Ratelimit } = await import("@upstash/ratelimit");
    const { Redis } = await import("@upstash/redis");
    const redis = new Redis({
      url: process.env.UPSTASH_REDIS_REST_URL,
      token: process.env.UPSTASH_REDIS_REST_TOKEN,
    });
    const ratelimit = new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(config.maxRequests, `${config.windowSeconds} s`),
      prefix: config.keyPrefix ?? "ratelimit",
    });
    const ip = getClientIp(req);
    const { success } = await ratelimit.limit(ip);
    if (!success) {
      res.status(429).json({ error: "Too many requests. Please try again later." });
      return false;
    }
    return true;
  } catch (err) {
    console.warn("[rateLimit] check failed:", (err as Error).message);
    return isVercelRuntime() ? deny(res) : true;
  }
}
