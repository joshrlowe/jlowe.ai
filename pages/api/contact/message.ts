import type { NextApiRequest, NextApiResponse } from "next";
import { getEmailConfig } from "@/lib/config";
import { sendEmail } from "@/lib/email/resend";
import { checkRateLimit } from "@/lib/utils/rateLimit";
import { validateEmail } from "@/lib/utils/validators";

export const config = { api: { bodyParser: { sizeLimit: "16kb" } } };

export default async function message(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).end();
  }
  if (
    !req.headers["content-type"]?.startsWith("application/json") ||
    req.headers["sec-fetch-site"] === "cross-site"
  ) {
    return res.status(400).end();
  }
  if (
    !(await checkRateLimit(req, res, {
      keyPrefix: "portfolio-contact",
      maxRequests: 5,
      windowSeconds: 3600,
    }))
  )
    return;
  const field = (value: unknown) => (typeof value === "string" ? value.trim() : "");
  const name = field(req.body?.name);
  const email = field(req.body?.email);
  const body = field(req.body?.message);
  if (
    !name ||
    name.length > 100 ||
    !body ||
    body.length > 2000 ||
    !validateEmail(email).isValid ||
    /[\r\n<>,;]/.test(email + name) ||
    req.body?.website
  ) {
    return res.status(400).json({ error: "Please check your name, email and message." });
  }
  const settings = getEmailConfig();
  if (!settings) return res.status(503).json({ error: "Direct email is unavailable." });
  const sent = await sendEmail({
    to: settings.ownerEmail,
    replyTo: email,
    subject: "New message from jlowe.ai",
    text: name + " <" + email + ">\n\n" + body,
  });
  if (!sent) return res.status(502).json({ error: "Delivery failed." });
  return res.status(200).json({ ok: true });
}
