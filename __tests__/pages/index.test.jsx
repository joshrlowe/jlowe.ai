import React from "react";
import { render, screen } from "@testing-library/react";
import Home, { getStaticProps } from "../../pages/index";
import { publishedProjects } from "@/lib/stellarProjects";

jest.mock("@/components/_design/stellar/Universe", () => ({
  Universe: () => <canvas data-testid="universe" />,
}));

jest.mock("@/components/SEO", () => {
  return function SEO({ title }) {
    return <div data-testid="seo" data-title={title} />;
  };
});

jest.mock("@/lib/prisma", () => ({
  pageContent: { findUnique: async () => null },
}));

jest.mock("@/lib/stellarProjects", () => ({
  publishedProjects: jest.fn(),
  projectPreview: (project) => project,
}));

const record = {
  featured: true,
  featuredOrder: 1,
  slug: "cross-model-apr-benchmark",
  title: "Code Repair Benchmark",
  summary: "A benchmark of model repairs.",
  year: 2025,
  category: "Machine learning",
  tools: ["Python"],
  image: null,
};

describe("Home", () => {
  beforeEach(() => {
    publishedProjects.mockResolvedValue([record]);
  });

  it("renders the arrival landing and its sections", () => {
    render(<Home selected={[record]} />);
    expect(screen.getByRole("heading", { level: 1, name: "Josh Lowe" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "About me" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Selected projects" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "More about me" })).toHaveAttribute("href", "/about");
    expect(screen.getByRole("heading", { name: "Let’s talk" })).toBeInTheDocument();
    expect(screen.queryByText(/Orlando|GitHub|LinkedIn|joshlowe.cs@gmail.com/)).toBeNull();
    expect(screen.getByTestId("seo")).toHaveAttribute(
      "data-title",
      "Josh Lowe — Machine Learning & Software Engineering"
    );
  });

  it("loads featured projects for the carousel", async () => {
    const result = await getStaticProps();
    expect(publishedProjects).toHaveBeenCalled();
    expect(result.revalidate).toBe(60);
    expect(result.props.selected).toEqual([record]);
    expect(result.props.landing.roleOneDetail).toBe("Leidos");
  });
});
