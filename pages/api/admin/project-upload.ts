import { handleUpload } from "@vercel/blob/client";
import { uploadPolicy } from "@/lib/projectUpload";
import { withAuth } from "@/lib/utils/authMiddleware";

export const config = { api: { bodyParser: { sizeLimit: "16kb" } } };

// Only the short-lived upload grant goes through Next. Media goes directly
// to Blob, so large papers and photos never become base64 JSON requests.
export default withAuth(async (req, res, token) => {
  res.setHeader("Cache-Control", "no-store");
  if (token.role !== "admin") return void res.status(403).end();
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return void res.status(405).end();
  }
  if (
    !req.headers["content-type"]?.startsWith("application/json") ||
    req.headers["sec-fetch-site"] === "cross-site" ||
    req.body?.type !== "blob.generate-client-token"
  ) {
    return void res.status(400).json({ error: "Invalid upload request." });
  }
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return void res.status(503).json({ error: "Project storage is not configured." });
  }
  try {
    const result = await handleUpload({
      request: req,
      body: req.body,
      onBeforeGenerateToken: async (path) => uploadPolicy(path),
    });
    res.status(200).json(result);
  } catch {
    res.status(400).json({ error: "Unable to authorize this upload." });
  }
});
