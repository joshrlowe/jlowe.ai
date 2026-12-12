import prisma from "@/lib/prisma";
import { work } from "@/components/_design/stellar/work";

function url(value: unknown) {
  if (typeof value !== "string") return null;
  try {
    return new URL(value).protocol === "https:" ? value : null;
  } catch {
    return null;
  }
}

export async function publishedProjects(slug?: string) {
  const rows = await prisma.project.findMany({
    where: { status: { not: "Draft" }, slug: slug ?? { not: null } },
    orderBy: { startDate: "desc" },
    select: {
      slug: true,
      title: true,
      category: true,
      shortDescription: true,
      longDescription: true,
      description: true,
      techStack: true,
      links: true,
      startDate: true,
      repositoryLink: true,
      status: true,
      backgroundImage: true,
    },
  });
  return rows.map((row) => {
    const curated = work.find((item) => item.slug === row.slug);
    const links = row.links as { github?: string; live?: string } | null;
    const stack = Array.isArray(row.techStack)
      ? row.techStack
      : Object.values(row.techStack ?? {}).flat();
    const technologies = stack
      .filter((x): x is string => typeof x === "string")
      .map((x) =>
        x === "PostgreSQL" || x === "PostgrSQL"
          ? "PostgreSQL"
          : x.replace(/^(Next\.js|React)(?:\.js| \d+)$/, "$1").replace("TypeSceipt", "TypeScript")
      );
    const notes = row.longDescription?.trim()
      ? row.longDescription.replaceAll("\\n", "\n").split(/\n\n+/).filter(Boolean)
      : (curated?.notes ?? []);
    return {
      slug: row.slug!,
      title: row.title?.trim() || curated?.name || "",
      year: row.startDate.getUTCFullYear(),
      category: row.category?.trim() || curated?.category || "Other",
      status: row.status === "InProgress" ? "In progress" : "Completed",
      tools: [...new Set(technologies)],
      summary: row.shortDescription?.trim() || curated?.summary || row.description || "",
      notes,
      repo: url(links?.github) ?? url(row.repositoryLink),
      demo: url(links?.live),
      image: url(row.backgroundImage),
    };
  });
}
export type Project = Awaited<ReturnType<typeof publishedProjects>>[number];
export type Preview = Omit<Project, "notes" | "repo" | "demo" | "status">;

export function projectPreview({
  slug,
  title,
  summary,
  year,
  category,
  tools,
  image,
}: Project): Preview {
  return { slug, title, summary, year, category, tools, image };
}
