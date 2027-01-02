import { restoreList } from "./rehearse.mjs";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { snapshot, restore, objects, databaseEnv } from "./backup.mjs";
import { withDrillKey } from "./drill-key.mjs";
import { compareHistory } from "./schema.mjs";

const host = "dummy.public.blob.vercel-storage.com";
const file = (idx) => ({
  url: "https://" + host + "/" + idx,
  pathname: "file-" + idx,
  size: 3,
  etag: "etag-" + idx,
});
const sdk = {
  list: async ({ cursor }) =>
    cursor ? { blobs: [file(1)] } : { blobs: [file(0)], hasMore: true, cursor: "next" },
  get: async (url) => ({
    statusCode: 200,
    blob: { ...file(Number(url.slice(-1))), contentType: "text/plain" },
    stream: new Response("abc").body,
  }),
};
test("Blob paging validates origin, object version, path and byte count", async () => {
  assert.equal((await Array.fromAsync(objects("token", host, sdk))).length, 2);
  for (const change of [
    { url: "https://example.com/file" },
    { etag: "different" },
    { size: 5 },
    { pathname: "wrong" },
  ]) {
    const list = async () => ({ blobs: [{ ...file(0), ...change }] });
    await assert.rejects(Array.fromAsync(objects("token", host, { ...sdk, list })));
  }
  await assert.rejects(
    Array.fromAsync(
      objects("token", host, {
        ...sdk,
        list: async () => ({ blobs: [], hasMore: true, cursor: "repeated" }),
      })
    )
  );
});

test("encrypted restore uses fixed filenames and fails on tampering, partial transfers and overwrite", () =>
  withDrillKey(async (root, key) => {
    const archive = root + "/archive";
    const db = Buffer.from("PGDMP-fixture");
    const sample = {
      pathname: "../escape",
      contentType: "text/plain",
      bytes: Buffer.from("example data"),
    };
    await snapshot(archive, key, db, [sample]);
    assert(!readFileSync(archive + "/database.gpg").includes(db));
    assert(!readFileSync(archive + "/complete.gpg").includes(Buffer.from("escape")));
    const result = restore(archive, root + "/out");
    assert.equal(result.blobs[0].pathname, sample.pathname);
    assert.deepEqual(readFileSync(root + "/out/blob-0"), sample.bytes);
    assert(!existsSync(root + "/escape"));
    assert.throws(() => restore(archive, root + "/out"));
    writeFileSync(archive + "/blob-0.gpg", readFileSync(archive + "/database.gpg"));
    assert.throws(() => restore(archive, root + "/wrong"), /Checksum/);
    writeFileSync(archive + "/complete.gpg", "corrupted");
    assert.throws(() => restore(archive, root + "/incomplete"));
  }));
test("database credentials are passed separately from arguments and require TLS", () => {
  const args = databaseEnv("postgresql://user:pass%21@example.invalid/preview?sslmode=disable");
  assert.equal(args.PGPASSWORD, "pass!");
  assert.equal(args.PGSSLMODE, "verify-full");
  assert.throws(() => databaseEnv("https://example.invalid/preview"));
});
test("ledger audit detects missing, divergent and unknown entries", () => {
  const result = compareHistory([
    { migration_name: "20261230000000_admin_mfa", complete: true, checksum: "unexpected" },
    { migration_name: "untracked" },
  ]);
  assert.equal(result.unknown, 1);
  assert.equal(result.divergent.length, 1);
  assert.equal(result.missing.length, result.total - 1);
});

test("restore list omits only redundant public schema creation", () => {
  const keep =
    "2; 1 2 TABLE DATA public projects owner\n3; 1 3 TRIGGER public knowledge_chunks x owner\n4; 1 4 SCHEMA - private owner";
  assert.equal(restoreList("6; 2615 2200 SCHEMA - public owner\n" + keep), keep);
});
