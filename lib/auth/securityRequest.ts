import type { NextApiRequest, NextApiResponse } from "next";

export function securityRequest(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    res.status(405).end();
    return false;
  }
  // Use the actual request host so branch previews and local ports work too.
  const { origin, host } = req.headers;
  const site = req.headers["sec-fetch-site"];
  const local = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host ?? "");
  const sameOrigin = origin === `https://${host}` || (local && origin === `http://${host}`);
  if (!host || !sameOrigin || (site && site !== "same-origin")) {
    res.status(403).end();
    return false;
  }
  if (req.headers["content-type"]?.split(";")[0].trim() !== "application/json") {
    res.status(415).end();
    return false;
  }

  return true;
}
