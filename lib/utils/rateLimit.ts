import type { NextApiRequest, NextApiResponse } from "next";
import { getClientIp } from "../observability/ip";

interface RateLimitConfig {
  maxRequests: number;
  windowSeconds: number;
  keyPrefix?: string;
  /** Login is the only door into the locked dev site, so it proceeds when Upstash is unset. */
  allowWhenUnconfigured?: boolean;
}

/**
 * Returns true if allowed, false if rate-limited (and 429 already sent).
 * On Vercel, a missing limiter or a limiter error rejects the request.
 * Local `next dev` still allows the request so work can proceed without Upstash.
 */
function deny(res: NextApiResponse): false {
  res.status(429).json({ error: "Too many requests. Please try again later." });
  return false;
}

function isVercelRuntime(): boolean {
  return process.env.VERCEL_ENV === "production" || process.env.VERCEL_ENV === "preview";
}

export async function checkRateLimit(
  req: NextApiRequest,
  res: NextApiResponse,
  config: RateLimitConfig
): Promise<boolean> {
  if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) {
    if (config.allowWhenUnconfigured || !isVercelRuntime()) return true;
    return deny(res);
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
