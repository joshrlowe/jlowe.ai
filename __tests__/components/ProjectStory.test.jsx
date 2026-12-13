import React from "react";
import { render, screen } from "@testing-library/react";
import { ProjectStory } from "@/components/_design/stellar/ProjectStory";
import { featuredProjects } from "@/components/_design/stellar/work";
import { publishedProjects, projectPreview } from "@/lib/stellarProjects";
import prisma from "@/lib/prisma";

jest.mock("@/components/_design/stellar/Layout", () => ({ Arrow: () => null }));
const url = "https://test.public.blob.vercel-storage.com/lens.pdf";
const record = {
  title: "A review",
  slug: "review",
  category: "Literature review",
  status: "Completed",
  contribution: "I compared two studies.",
  outcome: "Planning depends on context.",
  metric: "2",
  metricLabel: "Studies",
  startDate: new Date("2024-04-04"),
  releaseDate: new Date("2025-05-03"),
  longDescription: "Study A.\\n\\nStudy B.",
  shortDescription: "When is it helpful?",
  teamMembers: [{ name: "Ada" }],
  papers: [
    { title: "My paper", url },
    { title: "Bad", url: "javascript:bad" },
  ],
  links: { references: [{ title: "First study", url: "https://example.org/source" }] },
  images: [
    { src: "/images/cover.webp", position: "top", alt: "First cover" },
    "https://example.org/figure.jpg",
  ],
  backgroundImage: "/images/fallback.webp",
  featured: true,
  featuredOrder: 2,
};

test("published reviews show results, sources and only the public collaborator fields", async () => {
  prisma.project.findMany.mockResolvedValue([record]);
  const [project] = await publishedProjects("review");
  expect(prisma.project.findMany).toHaveBeenCalledWith(
    expect.objectContaining({
      where: { status: { not: "Draft" }, slug: "review" },
      select: expect.objectContaining({ teamMembers: { select: { name: true } } }),
    })
  );
  expect(projectPreview(project)).toMatchObject({
    image: "/images/cover.webp",
    position: "top",
    years: "2024–2025",
  });
  expect(projectPreview(project)).not.toHaveProperty("papers");
  expect(project.notes).toHaveLength(2);
  render(<ProjectStory project={project} />);
  for (const label of ["What I reviewed", "Key finding", "References", "Coauthors"]) {
    expect(screen.getByRole("heading", { name: label })).toBeVisible();
  }
  expect(screen.getByText("Ada")).toBeVisible();
  expect(screen.getByRole("link", { name: "Read paper" })).toHaveAttribute("href", url);
  expect(screen.getByRole("link", { name: "Download My paper" })).toHaveAttribute(
    "href",
    url + "?download=1"
  );
  expect(screen.queryByTitle("My paper")).toBeNull();
  expect(screen.queryByText("Bad")).toBeNull();
  expect(screen.getByRole("link", { name: "First study" })).toBeVisible();
  expect(screen.getByAltText("First cover")).toBeVisible();
  expect(screen.getByRole("region", { name: "Project gallery" })).toBeVisible();
});
test("the editor’s feature setting and order control carousel membership", () => {
  const first = { ...record, slug: "first", featuredOrder: 1 };
  const last = { ...record, slug: "later", featuredOrder: null };
  const unselected = { ...record, slug: "other", featured: false };
  expect(featuredProjects([last, record, unselected, first])).toEqual([first, record, last]);
  expect(featuredProjects([unselected])).toEqual([]);
});
