import type { NextApiRequest, NextApiResponse } from "next";
import { checkRateLimit } from "@/lib/utils/rateLimit";

export function allowContact(req: NextApiRequest, res: NextApiResponse) {
  return checkRateLimit(req, res, {
    keyPrefix: "portfolio-contact",
    maxRequests: 5,
    windowSeconds: 3600,
    databaseFallback: "Contact",
  });
}
