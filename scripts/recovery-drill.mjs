// Run through scripts/sandbox.mjs only. The source is the disposable Compose test DB.
import assert from "node:assert/strict";
import { execFileSync, spawn } from "node:child_process";
import { createHash, randomBytes } from "node:crypto";
import { once } from "node:events";
import { readFileSync, mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as pause } from "node:timers/promises";
import { PrismaClient } from "@prisma/client";
import { snapshot, restore } from "./ops/backup.mjs";
import { withDrillKey } from "./ops/drill-key.mjs";
import { testAdmin } from "./ops/rollback.mjs";
import { audit } from "./ops/schema.mjs";
import { probe } from "./uptime.mjs";

const original = "postgresql://portfolio:local-only@127.0.0.1:55433/portfolio";
assert.equal(process.env.DATABASE_URL, original);
assert.equal(process.env.PRISMA_DATABASE_URL, original);
assert.equal(process.env.DISABLE_CONTACT_DELIVERY, "1");
const restored = "drill_" + randomBytes(8).toString("hex");
const work = mkdtempSync(join(tmpdir(), "portfolio-drill-"));
const start = Date.now();
const hash = (data) => createHash("sha256").update(data).digest("hex");
const docker = (args, input) =>
  execFileSync(
    "docker",
    [
      "compose",
      "--env-file",
      "/dev/null",
      "-f",
      "docker-compose.yml",
      "exec",
      "-T",
      "test",
      ...args,
    ],
    { input, maxBuffer: 64 * 1024 * 1024 }
  );
const sql = (name, query) =>
  docker(["psql", "-XAt", "-v", "ON_ERROR_STOP=1", "-U", "portfolio", "-d", name, "-c", query])
    .toString()
    .trim();
const fingerprint = (db) =>
  hash(
    sql(
      db,
      `SELECT row_to_json(p)::text FROM projects p ORDER BY id;
  SELECT migration_name FROM _prisma_migrations WHERE finished_at IS NOT NULL ORDER BY migration_name;
  SELECT indexdef FROM pg_indexes WHERE schemaname='public' ORDER BY indexname;
  SELECT tgname FROM pg_trigger WHERE NOT tgisinternal ORDER BY tgname;`
    )
  );
const loopback = "127.0.0.1";
async function listen(server) {
  server.listen(0, loopback);
  await once(server, "listening");
  return "http://" + loopback + ":" + server.address().port;
}
const children = [];
async function launch(database) {
  const reserve = createServer();
  const origin = await listen(reserve);
  await new Promise((resolve) => reserve.close(resolve));
  const url = new URL(original);
  url.pathname = "/" + database;
  const child = spawn(
    process.execPath,
    [
      "node_modules/next/dist/bin/next",
      "start",
      "--hostname",
      loopback,
      "--port",
      new URL(origin).port,
    ],
    {
      env: {
        ...process.env,
        NODE_ENV: "production",
        NEXTAUTH_URL: origin,
        DATABASE_URL: String(url),
        PRISMA_DATABASE_URL: String(url),
      },
      stdio: "ignore",
    }
  );
  children.push(child);
  for (let i = 0; i < 100; i++) {
    if (child.exitCode !== null) throw Error("Local Next server stopped");
    try {
      if ((await fetch(origin + "/api/health", { signal: AbortSignal.timeout(3000) })).ok)
        return origin;
    } catch {
      /* still starting */
    }
    await pause(200);
  }
  throw Error("Local Next server did not become ready");
}
let upstream;
const traffic = createServer(async (req, res) => {
  try {
    // Forward only the local GET paths used by the uptime check.
    const path = new URL(req.url, "http://localhost").pathname;
    const out = await fetch(upstream + path, {
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
    });
    res.statusCode = out.status;
    const location = out.headers.get("location");
    if (location) res.setHeader("location", new URL(location, upstream).pathname);
    res.end(Buffer.from(await out.arrayBuffer()));
  } catch {
    res.writeHead(503).end();
  }
});
const database = new PrismaClient({ datasourceUrl: original });
let admin;
let created = false;
try {
  const count = Number(sql("portfolio", "SELECT count(*) FROM projects WHERE id LIKE 'fixture-%'"));
  assert(count > 0, "Expected sandbox fixtures");
  assert((await audit(original)).ok, "Schema and ledger audit failed");
  // Exercise the exact historical moderation migration without changing any
  // application table. These two fixture rows must keep their visibility.
  const moderation = readFileSync(
    "prisma/migrations/20260508120000_comment_moderation/migration.sql",
    "utf8"
  );
  const check = sql(
    "portfolio",
    `BEGIN;
    CREATE TEMP TABLE comments (approved boolean DEFAULT true, "createdAt" timestamp);
    SET LOCAL search_path = pg_temp;
    INSERT INTO comments (approved) VALUES (true),(false);
    ${moderation}
    SELECT bool_and("moderationStatus" = CASE WHEN approved THEN 'approved' ELSE 'held' END) FROM comments;
    ROLLBACK;`
  );
  assert(check.endsWith("t\nROLLBACK"), "Moderation backfill failed");
  const stable = await launch("portfolio");
  admin = await testAdmin(database);
  await admin.enroll(stable);
  const baseline = fingerprint("portfolio");
  const dump = docker(["pg_dump", "-Fc", "--no-owner", "--no-acl", "-U", "portfolio", "portfolio"]);
  const source = readFileSync("public/images/email-logo.png");
  const recovered = join(work, "decrypted");
  await withDrillKey(async (home, recipient) => {
    await snapshot(join(home, "archive"), recipient, dump, [
      { bytes: source, pathname: "upload.png", contentType: "image/png" },
    ]);
    restore(join(home, "archive"), recovered);
  });
  docker(["createdb", "-U", "portfolio", restored]);
  created = true;
  docker(
    [
      "pg_restore",
      "--exit-on-error",
      "--single-transaction",
      "--no-owner",
      "--no-acl",
      "-U",
      "portfolio",
      "-d",
      restored,
    ],
    readFileSync(join(recovered, "database"))
  );
  assert.equal(fingerprint(restored), baseline);
  console.log(
    "Verified restored projects, migrations, indexes and triggers",
    count,
    "fixtures in",
    Date.now() - start,
    "ms"
  );
  assert.equal(hash(readFileSync(join(recovered, "blob-0"))), hash(source));
  console.log("Restored the encrypted sample upload byte for byte");
  const candidate = await launch(restored);
  const origin = await listen(traffic);
  upstream = stable;
  await probe(origin);
  upstream = candidate;
  await probe(origin);
  await admin.verify(candidate);
  // Simulate a failed schema rollout only in the newly restored database.
  sql(restored, "ALTER TABLE admin_mfa RENAME TO unavailable_mfa");
  await assert.rejects(probe(origin), /health failed \(503\)/);
  const rollback = Date.now();
  upstream = stable;
  await probe(origin);
  await admin.verify(upstream);
  console.log("Restored and fallback builds both enforced MFA and accepted fresh codes");
  console.log(
    "Detected the failed candidate and verified fallback on loopback in",
    Date.now() - rollback,
    "ms"
  );
} finally {
  await admin?.remove();
  await database.$disconnect();
  traffic.close();
  traffic.closeAllConnections();
  for (const child of children) child.kill("SIGTERM");
  rmSync(work, { recursive: true, force: true });
  if (created) docker(["dropdb", "--force", "-U", "portfolio", restored]);
}
