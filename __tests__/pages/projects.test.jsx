import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { useRouter } from "next/router";
import ProjectsPage, { getStaticProps } from "../../pages/projects";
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
  projectPreview: (project) => project,
}));

const projects = [
  {
    slug: "ace-service-group",
    title: "Ace Service Group",
    summary: "A construction company site.",
    year: 2024,
    category: "Web & apps",
    tools: ["Next.js"],
    image: null,
  },
];

describe("Projects page", () => {
  beforeEach(() => {
    publishedProjects.mockResolvedValue(projects);
  });

  it("sets and clears the technology query without reloading or moving the page", () => {
    const router = { ...useRouter(), pathname: "/projects" };
    useRouter.mockReturnValue(router);
    const { rerender } = render(<ProjectsPage projects={projects} />);
    fireEvent.change(screen.getByRole("combobox", { name: "Technology" }), {
      target: { value: "Next.js" },
    });
    const options = { shallow: true, scroll: false };
    expect(router.replace).toHaveBeenCalledWith(
      { pathname: "/projects", query: { tool: "Next.js" } },
      undefined,
      options
    );
    rerender(<ProjectsPage projects={[]} />);
    fireEvent.click(screen.getByRole("button"));
    expect(router.replace).toHaveBeenLastCalledWith(
      { pathname: "/projects", query: {} },
      undefined,
      options
    );
  });

  it("lists published projects and links to each one", () => {
    render(<ProjectsPage projects={projects} />);
    expect(screen.getByRole("heading", { level: 1, name: "All projects" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Ace Service Group/ })).toHaveAttribute(
      "href",
      "/projects/ace-service-group"
    );
    expect(screen.getByRole("link", { name: "Selected projects" })).toHaveAttribute(
      "href",
      "/#projects"
    );
  });

  it("loads project previews", async () => {
    const result = await getStaticProps();
    expect(result.props.projects).toEqual(projects);
    expect(result.revalidate).toBe(60);
  });
});
