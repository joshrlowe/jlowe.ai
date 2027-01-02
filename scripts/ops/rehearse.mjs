import { pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { databaseEnv } from "./backup.mjs";

// Rehearse a hosted restore even if the managed role cannot create databases.
// Only COPY data from our dump is accepted. No archived SQL is run on the host.
export function rehearseProjects(connection, directory, expectedCluster) {
  const env = databaseEnv(connection);
  const run = (bin, args, input, settings = env) => {
    const result = spawnSync(bin, args, {
      input,
      env: settings,
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
      timeout: 60000,
    });
    if (result.status !== 0) throw Error("Restore command failed: " + bin);
    return result.stdout;
  };
  const archive = readFileSync(join(directory, "database"));
  const text = run("pg_restore", ["-a", "-t", "projects", "-f", "-"], archive, {
    PATH: process.env.PATH,
  });
  const lines = text.split("\n");
  const i = lines.findIndex((line) => line.startsWith("COPY public.projects ("));
  const end = lines.indexOf("\\.", i + 1);
  const columns = lines[i]?.match(
    /^COPY public\.projects (\([a-zA-Z0-9_, "]+\)) FROM stdin;$/
  )?.[1];
  if (!columns || end <= i || !/^\d+$/.test(expectedCluster))
    throw Error("Unexpected dump or database identity");
  const result = run(
    "psql",
    ["-XAtqw", "-v", "ON_ERROR_STOP=1"],
    [
      "BEGIN;",
      "SET LOCAL statement_timeout='30s';",
      "SELECT 1/((system_identifier::text='" +
        expectedCluster +
        "')::int) FROM pg_catalog.pg_control_system();",
      "CREATE TEMP TABLE phase6_projects (LIKE public.projects INCLUDING CONSTRAINTS INCLUDING INDEXES) ON COMMIT DROP;",
      "COPY pg_temp.phase6_projects " + columns + " FROM stdin;",
      ...lines.slice(i + 1, end + 1),
      "SELECT count(*),NOT EXISTS ((SELECT to_jsonb(p) FROM public.projects p EXCEPT ALL SELECT to_jsonb(p) FROM pg_temp.phase6_projects p) UNION ALL (SELECT to_jsonb(p) FROM pg_temp.phase6_projects p EXCEPT ALL SELECT to_jsonb(p) FROM public.projects p)) FROM pg_temp.phase6_projects;",
      "ROLLBACK;",
      "",
    ].join("\n"),
    { ...env, PGOPTIONS: "" }
  );
  if (!result.trim().endsWith("\n" + (end - i - 1) + "|t")) throw Error("Hosted comparison failed");
  return end - i - 1;
}

// A schema-scoped dump may include CREATE SCHEMA public. A fresh PostgreSQL
// database already owns that schema. Retain every other TOC entry, including
// the data, search indexes and triggers. The target must have pgvector.
export function restoreList(list) {
  return list
    .split("\n")
    .filter((line) => !/^\d+; \d+ \d+ SCHEMA - public /.test(line))
    .join("\n");
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv[2] !== "restore-list") throw Error("Expected restore-list");
  const list = readFileSync(0, "utf8");
  if (!list.includes("TABLE DATA public.projects") && !list.includes("TABLE DATA public projects"))
    throw Error("Unexpected archive");
  process.stdout.write(restoreList(list));
}
