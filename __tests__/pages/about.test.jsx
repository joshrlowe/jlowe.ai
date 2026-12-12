import React from "react";
import { render, screen } from "@testing-library/react";
import AboutPage from "@/pages/about";

jest.mock("@/components/_design/stellar/Universe", () => ({
  Universe: () => <canvas data-testid="universe" />,
}));

jest.mock("@/components/SEO", () => {
  return function SEO({ title, url }) {
    return <div data-testid="seo" data-title={title} data-url={url} />;
  };
});

describe("AboutPage", () => {
  it("renders the biography and links back to the portfolio", () => {
    render(<AboutPage />);
    expect(screen.getByRole("heading", { level: 1, name: "Josh Lowe" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Introduction" })).toHaveAttribute("href", "/#about");
    expect(screen.getByRole("link", { name: "Explore all projects" })).toHaveAttribute(
      "href",
      "/projects"
    );
    expect(screen.getByRole("link", { name: "Download résumé" })).toHaveAttribute(
      "href",
      "/josh-lowe-resume.pdf"
    );
    expect(screen.getByTestId("seo")).toHaveAttribute("data-url", "https://jlowe.ai/about");
  });
});
