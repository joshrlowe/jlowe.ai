import { execFileSync } from "node:child_process";

// The handwritten pgvector and full-text indexes cannot be represented in
// schema.prisma. A failing Prisma command must still fail the job.
const diff = execFileSync(
  "prisma",
  [
    "migrate",
    "diff",
    "--from-url",
    process.env.DATABASE_URL,
    "--to-schema-datamodel",
    "prisma/schema.prisma",
  ],
  { encoding: "utf8" }
);
const allowed =
  /^(?:No difference detected\.?|\[\*\] Changed the `knowledge_chunks` table|\[-\] Removed index on columns \((?:embedding|tsv)\))$/;
if (!diff.trim() || diff.split("\n").some((line) => line.trim() && !allowed.test(line.trim()))) {
  console.error("Migration history differs from schema.prisma", diff);
  process.exitCode = 1;
} else {
  console.log("Migration history matches schema.prisma apart from known SQL indexes.");
}
