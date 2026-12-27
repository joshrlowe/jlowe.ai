import { render, screen } from "@testing-library/react";
import TechnicalSkills from "@/components/About/TechnicalSkills/TechnicalSkills";

it("hides empty skills and accepts both current and legacy group formats", () => {
  const { container, rerender } = render(<TechnicalSkills />);
  expect(container).toBeEmptyDOMElement();
  rerender(
    <TechnicalSkills
      skills={[
        { category: "Tools", skills: ["Docker", { name: "Git" }] },
        { name: "Languages", items: ["TypeScript"] },
      ]}
    />
  );
  for (const name of ["Tools", "Languages"])
    expect(screen.getByRole("heading", { name })).toBeVisible();
  for (const name of ["Docker", "Git", "TypeScript"]) expect(screen.getByText(name)).toBeVisible();
});
