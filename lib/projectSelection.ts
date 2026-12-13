export const defaultProjectSlugs = [
  "pitch-recognition",
  "cinemr",
  "cross-model-apr-benchmark",
] as const;

type Feature = { featured?: boolean; featuredOrder?: number | null };

export function featuredProjects<T extends Feature>(projects: T[]) {
  return projects
    .filter((project) => project.featured)
    .sort((a, b) => (a.featuredOrder ?? Infinity) - (b.featuredOrder ?? Infinity));
}

export function defaultSelection<T extends { slug?: string | null }>(projects: T[]) {
  return defaultProjectSlugs.flatMap((slug) => {
    const match = projects.find((project) => project.slug === slug);
    return match ? [match] : [];
  });
}
