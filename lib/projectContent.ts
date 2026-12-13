// Shared by the editor, the API and the public project pages.
export type Resource = { title: string; url: string };
export type ImageInput = string | { url?: string; src?: string; alt?: string; position?: string };
export type ProjectImage = { url: string; alt: string; position: string };

export function webUrl(value: unknown) {
  if (typeof value !== "string" || !/^https:\/\//i.test(value.trim())) return null;
  try {
    const url = new URL(value);
    return url.hostname && !url.username && !url.password ? url.href : null;
  } catch {
    return null;
  }
}

export function imageUrl(value: unknown) {
  return typeof value === "string" &&
    /^\/images\/[\w/-]+\.(?:jpe?g|webp|png|gif|avif)$/i.test(value)
    ? value
    : webUrl(value);
}

export function projectImages(input: unknown): ProjectImage[] {
  if (!Array.isArray(input)) return [];
  return input.flatMap((item) => {
    const url = imageUrl(typeof item === "string" ? item : item?.url || item?.src);
    if (!url) return [];
    const alt = typeof item?.alt === "string" ? item.alt.trim() : "";
    const position = ["left", "right", "top", "bottom"].includes(item?.position)
      ? item.position
      : "center";
    return [{ url, alt, position }];
  });
}

export function resources(input: unknown): Resource[] {
  if (!Array.isArray(input)) return [];
  return input.flatMap((item) => {
    const url = webUrl(item?.url);
    const title = typeof item?.title === "string" ? item.title.trim() : "";
    return url && title ? [{ url, title }] : [];
  });
}

export function validateProjectContent(body: Record<string, unknown>) {
  if (
    body.teamMembers !== undefined &&
    (!Array.isArray(body.teamMembers) ||
      body.teamMembers.some(
        (member) =>
          typeof member?.name !== "string" ||
          !member.name.trim() ||
          (member.email != null && typeof member.email !== "string")
      ))
  ) {
    return "Provide a name for each collaborator.";
  }
  const links = body.links as Record<string, unknown> | undefined;
  if (links && (typeof links !== "object" || Array.isArray(links))) return "Invalid project links.";
  if ([links?.github, links?.live].some((value) => value && !webUrl(value))) {
    return "Use HTTPS links for the repository and live site.";
  }
  for (const list of [body.papers, links?.references]) {
    if (list !== undefined && (!Array.isArray(list) || resources(list).length !== list.length)) {
      return "Each paper and reference needs a title and an HTTPS link.";
    }
  }
  if (
    body.images !== undefined &&
    (!Array.isArray(body.images) ||
      body.images.length > 10 ||
      projectImages(body.images).length !== body.images.length)
  ) {
    return "Choose up to ten images with valid image URLs.";
  }
  if (body.backgroundImage && !imageUrl(body.backgroundImage)) return "Invalid fallback image.";
  if (
    body.featuredOrder != null &&
    (!Number.isSafeInteger(body.featuredOrder) ||
      Number(body.featuredOrder) < 1 ||
      Number(body.featuredOrder) > 2147483647)
  ) {
    return "Choose a positive whole number for the carousel order.";
  }
  for (const key of ["contribution", "outcome", "metric", "metricLabel"]) {
    if (body[key] != null && typeof body[key] !== "string") return "Invalid project text.";
  }
  return null;
}

export function projectYears(start: Date, release: Date | null, status: string | null) {
  const year = start.getUTCFullYear();
  const end = release?.getUTCFullYear() ?? (status === "InProgress" ? "Present" : year);
  return end === year ? String(year) : `${year}–${end}`;
}

export function paragraphs(value: string) {
  return value
    .replaceAll("\\n", "\n")
    .split(/\r?\n(?:\s*\r?\n)+/)
    .map((p) => p.trim())
    .filter(Boolean);
}
