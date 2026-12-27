import React, { useState } from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { ProjectForm } from "@/components/admin/projects";
import { uploadProjectFile } from "@/lib/projectUpload";

jest.mock("@/lib/projectUpload", () => ({ uploadProjectFile: jest.fn() }));
jest.mock("@/components/_design/stellar/Layout", () => ({ Arrow: () => null }));

const initial = {
  title: "Review of planning",
  slug: "planning",
  status: "Draft",
  category: "",
  startDate: "2025-01-12",
  releaseDate: "",
  contribution: "",
  outcome: "",
  metric: "",
  metricLabel: "",
  featured: false,
  featuredOrder: null,
  shortDescription: "What helps an agent plan?",
  longDescription: "Comparing tasks.",
  links: { github: "", live: "", references: [] },
  tags: [],
  techStack: [],
  papers: [],
  teamMembers: [],
  images: ["/images/old.webp", "/images/new.webp"],
  backgroundImage: "",
};

function Editor({ save }) {
  const [formData, setFormData] = useState(initial);
  return (
    <ProjectForm
      formData={formData}
      setFormData={setFormData}
      saving={false}
      onSave={(event) => {
        event.preventDefault();
        save(formData);
      }}
      onCancel={() => {}}
    />
  );
}

test("a review can be previewed and saved with its paper, reference, carousel position and chosen cover", async () => {
  const save = jest.fn();
  const url = "https://sample.public.blob.vercel-storage.com/planning.pdf";
  uploadProjectFile.mockResolvedValue(url);
  render(<Editor save={save} />);
  const edit = (label, value) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  const click = (name) => fireEvent.click(screen.getByRole("button", { name }));
  edit("Category", "Literature review");
  edit("What I reviewed", "I compared evaluation methods.");
  edit("Key finding", "Results varied by task.");
  edit("Highlight (optional)", "12");
  edit("What the number means", "Studies");
  edit("Fallback image", "/images/demo.png");
  const name = screen.getByPlaceholderText("Name");
  fireEvent.change(name, { target: { value: "Collaborator" } });
  fireEvent.click(within(name.parentElement).getByRole("button", { name: "Add" }));
  click("Make cover");
  edit("Alt text for image 1", "An example trajectory");
  edit("Crop focus for image 1", "top");
  fireEvent.click(screen.getByLabelText("Featured Project"));
  edit("Homepage order", "2");
  click("Add reference");
  edit("Reference title 1", "Study");
  edit("Reference URL 1", "https://example.org/study");
  const file = new File(["%PDF-1.7"], "planning.pdf", { type: "application/pdf" });
  fireEvent.change(screen.getByLabelText("Paper file"), { target: { files: [file] } });
  expect(await screen.findByLabelText("Paper title 1")).toHaveValue("planning");
  edit("Paper title 1", "Planning");
  click("Preview project");
  const article = within(screen.getByRole("article"));
  expect(article.getByText("Results varied by task.")).toBeVisible();
  expect(article.getByAltText("An example trajectory")).toBeVisible();
  expect(article.getByRole("link", { name: "Read paper" })).toHaveAttribute("href", url);
  expect(article.getByRole("link", { name: "Study" })).toBeVisible();
  expect(save).not.toHaveBeenCalled();
  click("Continue editing");
  click("Create");
  expect(save).toHaveBeenCalledWith(
    expect.objectContaining({
      featured: true,
      featuredOrder: 2,
      metric: "12",
      metricLabel: "Studies",
      backgroundImage: "/images/demo.png",
      teamMembers: [expect.objectContaining({ name: "Collaborator" })],
      papers: [{ title: "Planning", url }],
      outcome: "Results varied by task.",
      images: [
        { url: "/images/new.webp", alt: "An example trajectory", position: "top" },
        "/images/old.webp",
      ],
      links: expect.objectContaining({
        references: [{ title: "Study", url: "https://example.org/study" }],
      }),
    })
  );
});

test("a failed PDF upload keeps manual links editable and supports reordering and removal", async () => {
  render(<Editor save={jest.fn()} />);
  uploadProjectFile.mockRejectedValueOnce(new Error("Storage unavailable"));
  const file = screen.getByLabelText("Paper file");
  const picker = jest.spyOn(file, "click").mockImplementation(() => {});
  fireEvent.click(screen.getByRole("button", { name: "Upload PDF" }));
  expect(picker).toHaveBeenCalled();
  fireEvent.change(file, {
    target: { files: [new File(["pdf"], "demo.pdf", { type: "application/pdf" })] },
  });
  expect(await screen.findByRole("alert")).toHaveTextContent("Storage unavailable");
  for (const index of [1, 2]) {
    fireEvent.click(screen.getByRole("button", { name: "Add PDF link" }));
    fireEvent.change(screen.getByLabelText("Paper title " + index), {
      target: { value: "Paper " + index },
    });
  }
  fireEvent.click(screen.getByRole("button", { name: "Make primary" }));
  expect(screen.getByLabelText("Paper title 1")).toHaveValue("Paper 2");
  const row = screen.getByLabelText("Paper title 2").parentElement;
  fireEvent.click(within(row).getByRole("button", { name: "Remove" }));
  expect(screen.queryByLabelText("Paper title 2")).toBeNull();
  expect(screen.getByLabelText("Paper title 1")).toHaveValue("Paper 2");
});
