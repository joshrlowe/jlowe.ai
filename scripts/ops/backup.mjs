// Only ciphertext is written to the snapshot. Never use a Blob path as a filename.
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { get, list } from "@vercel/blob";

const limit = 256 * 1024 * 1024; // per file, fail closed on oversized snapshots
const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
function requireValue(value, message) {
  if (!value) throw Error(message);
}

const baseEnv = () => ({
  PATH: process.env.PATH,
  HOME: process.env.HOME,
  GNUPGHOME: process.env.GNUPGHOME,
});
function command(binary, args, input, env = baseEnv()) {
  const run = spawnSync(binary, args, { input, env, timeout: 300000, maxBuffer: limit });
  requireValue(
    run.status === 0 && run.stdout.length,
    binary + " failed or exceeded its size/time limit"
  );
  return run.stdout;
}

export function databaseEnv(connection) {
  const url = new URL(connection);
  requireValue(
    ["postgres:", "postgresql:"].includes(url.protocol) &&
      url.hostname &&
      url.username &&
      url.password &&
      /^\/[\w-]+$/.test(url.pathname),
    "Invalid database connection"
  );
  return {
    ...baseEnv(),
    PGHOST: url.hostname,
    PGPORT: url.port || "5432",
    PGUSER: decodeURIComponent(url.username),
    PGPASSWORD: decodeURIComponent(url.password),
    PGDATABASE: url.pathname.slice(1),
    PGCONNECT_TIMEOUT: "15",
    PGSSLMODE: "verify-full",
    PGSSLROOTCERT: "system",
    PGOPTIONS: "-c default_transaction_read_only=on",
  };
}

export function dump(connection) {
  return command(
    "pg_dump",
    ["-Fc", "--no-owner", "--no-acl", "--no-password", "--lock-wait-timeout=5s", "--schema=public"],
    undefined,
    databaseEnv(connection)
  );
}

export async function* objects(token, expectedHost, sdk = { get, list }) {
  requireValue(
    token && /^[a-z0-9-]+\.public\.blob\.vercel-storage\.com$/.test(expectedHost),
    "Missing public store binding"
  );
  const seen = new Set(),
    cursors = new Set();
  let cursor;
  do {
    const page = await sdk.list({ token, cursor, limit: 100 });
    for (const item of page.blobs) {
      const u = new URL(item.url);
      requireValue(
        u.origin === "https://" + expectedHost &&
          !u.username &&
          !u.password &&
          !seen.has(item.pathname) &&
          item.size <= limit,
        "Unexpected store, duplicate or oversized file"
      );
      seen.add(item.pathname);
      const result = await sdk.get(item.url, { token, access: "public", useCache: false });
      requireValue(
        result?.statusCode === 200 &&
          result.blob.etag === item.etag &&
          result.blob.pathname === item.pathname,
        "Object changed during backup"
      );
      const bytes = Buffer.from(await new Response(result.stream).arrayBuffer());
      requireValue(bytes.length === item.size, "Object size changed");
      yield {
        pathname: item.pathname,
        contentType: result.blob.contentType,
        etag: item.etag,
        bytes,
      };
    }
    if (!page.hasMore) break;
    requireValue(page.cursor && !cursors.has(page.cursor), "Invalid Blob pagination");
    cursor = page.cursor;
    cursors.add(cursor);
  } while (cursor);
}

export async function snapshot(directory, recipient, database, blobs) {
  requireValue(
    recipient && database.subarray(0, 5).toString() === "PGDMP",
    "Missing recipient or PostgreSQL archive"
  );
  mkdirSync(directory, { mode: 0o700 });
  function seal(name, bytes) {
    const cipher = command(
      "gpg",
      ["--no-options", "--batch", "--output", "-", "--encrypt", "--recipient-file", recipient],
      bytes
    );
    writeFileSync(join(directory, name + ".gpg"), cipher, { flag: "wx", mode: 0o600 });
    return { size: bytes.length, sha256: sha(bytes) };
  }
  const manifest = {
    version: 1,
    createdAt: new Date().toISOString(),
    database: seal("database", database),
    blobs: [],
  };
  for await (const { bytes, pathname, contentType, etag } of blobs) {
    manifest.blobs.push({
      pathname,
      contentType,
      etag,
      ...seal("blob-" + manifest.blobs.length, bytes),
    });
  }
  // Last object is the commit marker. Incomplete transfers cannot be restored.
  seal("complete", Buffer.from(JSON.stringify(manifest)));
  return manifest.blobs.length;
}

export function restore(directory, destination) {
  const open = (name) =>
    command("gpg", ["--no-options", "--batch", "--decrypt", join(directory, name + ".gpg")]);
  const manifest = JSON.parse(open("complete").toString());
  requireValue(manifest.version === 1 && Array.isArray(manifest.blobs), "Unknown archive format");
  mkdirSync(destination, { mode: 0o700 });
  const write = (name, bytes) =>
    writeFileSync(join(destination, name), bytes, { mode: 0o600, flag: "wx" });
  for (const [i, meta] of [manifest.database, ...manifest.blobs].entries()) {
    const name = i === 0 ? "database" : "blob-" + (i - 1);
    const bytes = open(name);
    requireValue(bytes.length === meta.size && sha(bytes) === meta.sha256, "Checksum mismatch");
    write(name, bytes);
  }
  write("manifest.json", JSON.stringify(manifest));
  return manifest;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [action, dir, output] = process.argv.slice(2);
  try {
    if (action === "restore") {
      console.log("Verified database and uploaded files", restore(dir, output).blobs.length);
    } else if (action === "create") {
      const {
        BACKUP_DATABASE_URL,
        BACKUP_PUBLIC_KEY,
        BACKUP_BLOB_TOKEN,
        BACKUP_BLOB_HOST,
        BACKUP_DATABASE_FINGERPRINT,
      } = process.env;
      const env = databaseEnv(BACKUP_DATABASE_URL);
      const cluster = command(
        "psql",
        [
          "-XAtw",
          "-v",
          "ON_ERROR_STOP=1",
          "-c",
          "SELECT system_identifier FROM pg_catalog.pg_control_system()",
        ],
        undefined,
        env
      );
      requireValue(
        sha(cluster.toString().trim()) === BACKUP_DATABASE_FINGERPRINT,
        "Unexpected database"
      );
      const n = await snapshot(
        dir,
        BACKUP_PUBLIC_KEY,
        dump(BACKUP_DATABASE_URL),
        objects(BACKUP_BLOB_TOKEN, BACKUP_BLOB_HOST)
      );
      console.log("Encrypted database and uploaded files", n);
    } else throw Error("Unknown command");
  } catch {
    console.error(
      "Snapshot failed. Verify source binding, key, checksums and tool versions. Never publish a partial snapshot."
    );
    process.exitCode = 1;
  }
}
