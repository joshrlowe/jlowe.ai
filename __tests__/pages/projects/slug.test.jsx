import React from "react";
import { render, screen } from "@testing-library/react";
import ProjectPage, { getStaticPaths, getStaticProps } from "../../../pages/projects/[slug]";
import { publishedProjects } from "@/lib/stellarProjects";

jest.mock("@/components/_design/stellar/Universe", () => ({
  Universe: () => <canvas data-testid="universe" />,
}));

jest.mock("@/components/SEO", () => {
  return function SEO({ title }) {
    return <div data-testid="seo" data-title={title} />;
  };
});

jest.mock("@/components/JsonLd", () => {
  return function JsonLd() {
    return <script data-testid="jsonld" />;
  };
});

jest.mock("@/lib/stellarProjects", () => ({
  publishedProjects: jest.fn(),
}));

const project = {
  slug: "ace-service-group",
  title: "Ace Service Group",
  summary: "A construction company site.",
  year: 2024,
  years: "2024",
  collaborators: [],
  gallery: [],
  papers: [],
  references: [],
  outcome: "The site launched.",
  contribution: "I implemented the site.",
  category: "Web & apps",
  status: "Completed",
  tools: ["Next.js"],
  notes: ["The team needed a site."],
  repo: "https://github.com/example/ace",
  demo: "https://example.com",
  image: null,
};

describe("Project page", () => {
  beforeEach(() => {
    publishedProjects.mockResolvedValue([project]);
  });

  it("renders the project and its links", () => {
    render(<ProjectPage project={project} />);
    expect(
      screen.getByRole("heading", { level: 1, name: "Ace Service Group" })
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "All projects" })).toHaveAttribute("href", "/projects");
    expect(screen.getByRole("link", { name: "View code" })).toHaveAttribute(
      "href",
      "https://github.com/example/ace"
    );
    expect(screen.getByText("I implemented the site.")).toBeVisible();
    expect(screen.getByText("The site launched.")).toBeVisible();
    expect(screen.queryByRole("link", { name: "Read paper" })).toBeNull();
    expect(screen.getAllByTestId("jsonld")).toHaveLength(2);
  });

  it("builds a path for each published project", async () => {
    const result = await getStaticPaths();
    expect(result.fallback).toBe("blocking");
    expect(result.paths).toEqual([{ params: { slug: "ace-service-group" } }]);
  });

  it("loads the published project and site copy for the requested slug", async () => {
    const result = await getStaticProps({ params: { slug: project.slug } });
    expect(publishedProjects).toHaveBeenCalledWith(project.slug);
    expect(result).toEqual({
      props: { project, site: expect.any(Object), archive: expect.any(Object) },
      revalidate: 60,
    });
  });

  it("returns not found when the project is missing", async () => {
    publishedProjects.mockResolvedValue([]);
    const result = await getStaticProps({ params: { slug: "missing" } });
    expect(result).toEqual({ notFound: true, revalidate: 60 });
  });
});
