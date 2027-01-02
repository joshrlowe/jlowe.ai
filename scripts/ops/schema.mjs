import { PrismaClient } from "@prisma/client";
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { pathToFileURL } from "node:url";

export function compareHistory(rows) {
  const migrations = readdirSync("prisma/migrations").filter((name) => /^\d{14}_/.test(name));
  const result = { total: migrations.length, verified: [], missing: [], divergent: [] };
  for (const name of migrations) {
    const hash = createHash("sha256")
      .update(readFileSync("prisma/migrations/" + name + "/migration.sql"))
      .digest("hex");
    const entries = rows.filter((row) => row.migration_name === name);
    if (!entries.length) result.missing.push(name);
    else if (entries.length === 1 && entries[0].complete && entries[0].checksum === hash)
      result.verified.push(name);
    else result.divergent.push(name);
  }
  result.unknown = rows.filter((row) => !migrations.includes(row.migration_name)).length;
  return result;
}

export async function audit(url) {
  if (!url) throw Error("An explicit database URL is required");
  const db = new PrismaClient({ datasourceUrl: url, log: [] });
  try {
    const report = await db.$transaction(async (tx) => {
      await tx.$executeRawUnsafe("SET TRANSACTION READ ONLY");
      const [state] = await tx.$queryRaw`
        SELECT to_regclass('public._prisma_migrations') IS NOT NULL AS ledger,
        EXISTS(SELECT 1 FROM pg_indexes WHERE schemaname='public' AND tablename='knowledge_chunks' AND indexname='knowledge_chunks_embedding_hnsw' AND indexdef LIKE '%USING hnsw (embedding vector_cosine_ops)%') AS vector,
        EXISTS(SELECT 1 FROM pg_indexes WHERE schemaname='public' AND tablename='knowledge_chunks' AND indexname='knowledge_chunks_tsv_gin' AND indexdef LIKE '%USING gin (tsv)%') AS search,
        EXISTS(SELECT 1 FROM pg_trigger WHERE tgrelid='public.knowledge_chunks'::regclass AND tgname='knowledge_chunks_tsv_update' AND tgenabled IN ('O','A') AND NOT tgisinternal) AS trigger,
        EXISTS(SELECT 1 FROM pg_constraint WHERE conrelid='public.admin_mfa'::regclass AND confrelid='public.admin_users'::regclass AND conname='admin_mfa_adminId_fkey' AND convalidated AND confdeltype='c' AND confupdtype='c') AS mfa`;
      const rows = state.ledger
        ? await tx.$queryRaw`SELECT migration_name,checksum,finished_at IS NOT NULL AS complete FROM public._prisma_migrations WHERE rolled_back_at IS NULL`
        : [];
      return { ...state, ...compareHistory(rows) };
    });
    // No credentials on the command line. Prisma only introspects the source.
    const diff = spawnSync(
      "./node_modules/.bin/prisma",
      [
        "migrate",
        "diff",
        "--from-schema-datasource",
        "prisma/schema.prisma",
        "--to-schema-datamodel",
        "prisma/schema.prisma",
      ],
      {
        encoding: "utf8",
        timeout: 60000,
        env: {
          PATH: process.env.PATH,
          HOME: process.env.HOME,
          DATABASE_URL: url,
          CHECKPOINT_DISABLE: "1",
        },
      }
    );
    if (diff.status !== 0 || !diff.stdout.trim()) throw Error("Schema comparison failed");
    const exceptions =
      /^(?:No difference detected\.?|\[\*\] Changed the `knowledge_chunks` table|\[-\] Removed index on columns \((?:embedding|tsv)\))$/;
    const changes = diff.stdout
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l && !exceptions.test(l));
    // Never print unreviewed catalog content (including column defaults).
    report.schemaChanges = changes.length;
    report.missingModerationColumns = [
      "moderatedAt",
      "moderationModel",
      "moderationScores",
      "moderationStatus",
    ].filter((name) => changes.includes("[+] Added column \`" + name + "\`"));
    report.ok =
      !changes.length &&
      !report.missing.length &&
      !report.divergent.length &&
      !report.unknown &&
      report.trigger &&
      report.search &&
      report.vector &&
      report.mfa;
    return report;
  } finally {
    await db.$disconnect();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const report = await audit(process.env.AUDIT_DATABASE_URL);
    console.log(JSON.stringify(report, null, 2));
    if (!report.ok) process.exitCode = 1;
  } catch {
    console.error(
      "Read-only schema audit failed. Check AUDIT_DATABASE_URL and catalog permissions."
    );
    process.exitCode = 1;
  }
}
