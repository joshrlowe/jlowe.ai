import prisma from "@/lib/prisma";
import { work } from "@/components/_design/stellar/work";

import {
  projectImages,
  resources,
  webUrl,
  imageUrl,
  paragraphs,
  projectYears,
} from "./projectContent";

export async function publishedProjects(slug?: string) {
  const rows = await prisma.project.findMany({
    where: { status: { not: "Draft" }, slug: slug ?? { not: null } },
    orderBy: [{ startDate: "desc" }, { id: "asc" }],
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
      releaseDate: true,
      repositoryLink: true,
      status: true,
      backgroundImage: true,
      images: true,
      papers: true,
      teamMembers: { select: { name: true } },
      featured: true,
      featuredOrder: true,
      contribution: true,
      outcome: true,
      metric: true,
      metricLabel: true,
    },
  });
  return rows.map((row) => {
    const curated = work.find((item) => item.slug === row.slug);
    const links = row.links as { github?: string; live?: string; references?: unknown } | null;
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
    const notes =
      row.longDescription != null ? paragraphs(row.longDescription) : (curated?.notes ?? []);
    const images = projectImages(row.images);
    const cover =
      imageUrl(row.backgroundImage) ?? (curated ? `/images/projects/${curated.slug}.webp` : null);
    return {
      slug: row.slug!,
      title: row.title?.trim() || curated?.name || "",
      year: row.startDate.getUTCFullYear(),
      years: projectYears(row.startDate, row.releaseDate, row.status),
      category: row.category?.trim() || curated?.category || "Other",
      status: row.status === "InProgress" ? "In progress" : "Completed",
      tools: [...new Set(technologies)],
      summary: row.shortDescription?.trim() ?? curated?.summary ?? row.description ?? "",
      notes,
      repo: webUrl(links?.github) ?? webUrl(row.repositoryLink),
      demo: webUrl(links?.live),
      image: images[0]?.url ?? cover,
      imageAlt: images[0]?.alt ?? "",
      position: images[0]?.position ?? "center",
      fallback: cover,
      gallery: images.slice(1),
      papers: resources(row.papers),
      references: resources(links?.references),
      collaborators: row.teamMembers.map((person) => person.name),
      contribution: row.contribution,
      outcome: row.outcome,
      metric: row.metric,
      metricLabel: row.metricLabel,
      featured: row.featured,
      featuredOrder: row.featuredOrder,
    };
  });
}
export type Project = Awaited<ReturnType<typeof publishedProjects>>[number];
export function projectPreview({
  slug,
  title,
  summary,
  year,
  years,
  category,
  tools,
  image,
  imageAlt,
  position,
  fallback,
  featured,
  featuredOrder,
}: Project) {
  return {
    slug,
    title,
    summary,
    year,
    years,
    category,
    tools,
    image,
    imageAlt,
    position,
    fallback,
    featured,
    featuredOrder,
  };
}
export type Preview = ReturnType<typeof projectPreview>;
