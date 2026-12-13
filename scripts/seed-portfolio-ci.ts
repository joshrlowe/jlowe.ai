import { PrismaClient } from "@prisma/client";
import { work } from "../components/_design/stellar/work";
import { defaultProjectSlugs } from "../lib/projectSelection";

// The build reads published projects during static rendering. These fixtures
// also give Playwright the featured carousel and a second technology to filter.
async function seed() {
  const url = new URL(process.env.DATABASE_URL ?? "");
  if (
    process.env.CI !== "true" ||
    !["localhost", "127.0.0.1"].includes(url.hostname) ||
    url.pathname !== "/test_db"
  ) {
    throw new Error("Portfolio fixtures require the local CI test database.");
  }
  const db = new PrismaClient();
  try {
    await db.project.createMany({
      data: work.map(({ slug, name, category, summary, notes }) => {
        const position = defaultProjectSlugs.findIndex((s) => s === slug);
        return {
          slug,
          title: name,
          category,
          shortDescription: summary,
          longDescription: notes.join("\n\n"),
          status: "Completed",
          startDate: new Date(slug === "cinemr" ? "2025-01-01" : "2026-01-01"),
          releaseDate: new Date("2026-05-01"),
          techStack: category === "Machine learning" ? ["Python"] : ["TypeScript"],
          featured: position >= 0,
          featuredOrder: position >= 0 ? position + 1 : null,
        };
      }),
      skipDuplicates: true,
    });
  } finally {
    await db.$disconnect();
  }
}
seed().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
