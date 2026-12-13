import type { Prisma } from "@prisma/client";
import { featuredProjects } from "./projectSelection";

// Called in a transaction so readers only see the old order or the complete new one.
export async function saveProjectSelection(
  tx: Prisma.TransactionClient,
  ids: string[],
  previous: string[]
) {
  const projects = await tx.project.findMany({
    where: { status: { not: "Draft" }, slug: { not: null } },
    select: { id: true, slug: true, featured: true, featuredOrder: true },
    orderBy: [{ startDate: "desc" }, { id: "asc" }],
  });
  const current = featuredProjects(projects).map((project) => project.id);
  if (previous.length !== current.length || current.some((id, index) => previous[index] !== id)) {
    return "The homepage selection changed. Reload Projects before editing it again.";
  }
  const positions = new Map(ids.map((id, index) => [id, index + 1]));
  if (
    positions.size !== ids.length ||
    ids.some((id) => !projects.some((project) => project.id === id && project.slug))
  ) {
    return "Choose each published project only once. Reload Projects if a project is missing.";
  }
  for (const project of projects) {
    const featuredOrder = positions.get(project.id) ?? null;
    const featured = featuredOrder !== null;
    if (project.featured === featured && (project.featuredOrder === featuredOrder || !featured))
      continue;
    await tx.project.update({
      where: { id: project.id },
      data: { featured, featuredOrder },
    });
  }
  return null;
}
