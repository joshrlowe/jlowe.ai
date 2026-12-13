import type { NextApiRequest, NextApiResponse } from "next";
import { allowContact } from "@/lib/email/contactLimit";
import { contactDeliveryEnabled, sendContactMessage } from "@/lib/email/contact";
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
  if (!contactDeliveryEnabled()) return res.status(503).json({ error: "Delivery disabled." });
  if (!(await allowContact(req, res))) return;
  const sent = await sendContactMessage(name, email, body);
  if (!sent) return res.status(502).json({ error: "Delivery failed." });
  return res.status(200).json({ ok: true });
}
