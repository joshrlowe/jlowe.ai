import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import { ProjectStory } from "@/components/_design/stellar/ProjectStory";
import { featuredProjects } from "@/lib/projectSelection";
import { publishedProjects, projectPreview } from "@/lib/stellarProjects";
import prisma from "@/lib/prisma";

jest.mock("@/components/_design/stellar/Layout", () => ({ Arrow: () => null }));
// The global Next Image mock drops onError, which drives the preview fallback chain.
jest.mock(
  "next/image",
  () =>
    function Image({ src, alt, onError }) {
      return <img src={src} alt={alt} onError={onError} />;
    }
);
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

test("the desktop paper reader closes cleanly while mobile and modified clicks retain normal links", async () => {
  prisma.project.findMany.mockResolvedValueOnce([record]);
  const [project] = await publishedProjects("review");
  const { container } = render(<ProjectStory project={project} />);
  const dialog = container.querySelector("dialog");
  dialog.showModal = jest.fn(() => {
    dialog.open = true;
  });
  dialog.close = () => {
    dialog.open = false;
    dialog.dispatchEvent(new Event("close"));
  };
  const read = screen.getByRole("link", { name: "Read paper" });
  expect(fireEvent.click(read, { ctrlKey: true })).toBe(true);
  matchMedia.mockReturnValueOnce({ matches: true });
  expect(fireEvent.click(read)).toBe(true);
  expect(dialog.showModal).not.toHaveBeenCalled();
  expect(fireEvent.click(read)).toBe(false);
  expect(screen.getByTitle("My paper")).toHaveAttribute("src", url);
  expect(screen.getByRole("link", { name: "Open separately" })).toHaveAttribute("href", url);
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  expect(screen.queryByTitle("My paper")).toBeNull();
  fireEvent.click(screen.getByRole("link", { name: /PDF.*My paper/ }));
  expect(dialog.showModal).toHaveBeenCalledTimes(2);
});

test("normalizes legacy technologies and falls back when both project images fail", async () => {
  prisma.project.findMany.mockResolvedValueOnce([
    {
      ...record,
      category: "Web & apps",
      techStack: {
        web: ["React.js", "React 18", "TypeSceipt"],
        data: ["PostgrSQL", "PostgreSQL", null],
      },
      links: { github: "https://example.test/code", live: "https://colab.example.test/notebook" },
      papers: [{ title: "External paper", url: "https://example.test/notes.pdf" }],
    },
  ]);
  const [project] = await publishedProjects();
  expect(project.tools).toEqual(["React", "TypeScript", "PostgreSQL"]);
  render(<ProjectStory project={project} />);
  expect(screen.getByRole("link", { name: "Open notebook" })).toHaveAttribute("href", project.demo);
  expect(screen.getByRole("link", { name: "View code" })).toHaveAttribute("href", project.repo);
  expect(screen.queryByRole("link", { name: /Download/ })).toBeNull();
  const image = screen.getByAltText("First cover");
  fireEvent.error(image);
  expect(image).toHaveAttribute("src", "/images/fallback.webp");
  fireEvent.error(image);
  expect(image).toHaveAttribute("src", "/images/arrival-stars.webp");
});
