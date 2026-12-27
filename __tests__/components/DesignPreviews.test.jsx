import { render, screen } from "@testing-library/react";
import ProjectDetailV2 from "@/components/_design/ProjectDetailV2";
import HeroV2 from "@/components/_design/HeroV2";

jest.mock("next/dynamic", () => () => () => null);

it("exposes the animated headline as one heading and keeps the action links accessible", () => {
  render(<HeroV2 attribution="Example author" />);
  const title = screen.getByRole("heading", { name: "I build AI systems that ship." });
  expect(title.querySelector('[aria-hidden="true"]')).toHaveTextContent(
    title.getAttribute("aria-label")
  );
  expect(screen.getByText("Example author")).toBeVisible();
  expect(screen.getAllByRole("link").map((a) => a.getAttribute("href"))).toEqual([
    "/projects",
    "/contact",
  ]);
});

it("normalizes named items, saved JSON and text in a case study", () => {
  render(
    <ProjectDetailV2
      project={{
        title: "Study",
        startDate: "2025-12-31T23:00:00-03:00",
        longDescription: "First paragraph.\n\nSecond paragraph.",
        tags: "Applied AI",
        techStack: JSON.stringify(["Python", { name: "Rust" }, null, {}]),
        pullQuote: "A useful outcome.",
      }}
    />
  );
  expect(screen.getByRole("heading", { name: "Study" })).toBeInTheDocument();
  for (const phrase of [
    "2026",
    "Applied AI",
    "Python",
    "Rust",
    "First paragraph.",
    "Second paragraph.",
    "A useful outcome.",
  ]) {
    expect(screen.getByRole("region", { name: "Case study: Study" })).toHaveTextContent(phrase);
  }
});

it("uses the short description when optional project metadata is missing", () => {
  const { container } = render(
    <ProjectDetailV2
      project={{
        title: "Study",
        startDate: "unknown",
        shortDescription: "Exploring data leakage.",
        tags: 42,
      }}
    />
  );
  expect(container).toHaveTextContent("Exploring data leakage.");
  expect(container).not.toHaveTextContent(/Invalid Date|NaN|undefined/);
});
