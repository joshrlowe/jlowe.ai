import { useState } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import AboutSettingsSection from "@/components/admin/AboutSettingsSection";
import EntryForm from "@/components/admin/about/EntryForm";

const mockToast = jest.fn();
jest.mock("@/components/admin/ToastProvider", () => ({
  useToast: () => ({ showToast: mockToast }),
}));

const originalFetch = global.fetch;
afterEach(() => {
  global.fetch = originalFetch;
});

async function edit(data = {}) {
  global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => data });
  render(<AboutSettingsSection />);
  await screen.findByText("Save All Changes");
}

async function save() {
  fireEvent.click(screen.getByText("Save All Changes"));
  await waitFor(() =>
    expect(mockToast).toHaveBeenCalledWith("About page settings saved!", "success")
  );
  const [url, request] = fetch.mock.calls[1];
  expect(url).toBe("/api/admin/about");
  expect(request.method).toBe("PUT");
  return JSON.parse(request.body);
}

const change = (input, value) => fireEvent.change(input, { target: { value } });
const enter = (input, value) => {
  change(input, value);
  fireEvent.keyDown(input, { key: "Enter" });
};
const click = (name) => fireEvent.click(screen.getByRole("button", { name }));

test("nested skills and related projects keep their own edits across additions and removals", async () => {
  await edit();
  click(/Skill Categories/);
  click(/Add Skill Category/);
  change(screen.getByLabelText("Category Name"), "Tools");
  click(/Add Skill to Tools/);
  expect(screen.getByLabelText("Expertise Level")).toHaveValue("Intermediate");
  change(screen.getByLabelText("Skill Name"), "SQL");
  change(screen.getByLabelText("Expertise Level"), "Expert");
  click(/Add Project/);
  change(screen.getByPlaceholderText("Project name"), "Index");
  change(screen.getByPlaceholderText("URL (optional)"), "https://example.test/index");
  click(/Add Project/);
  fireEvent.click(screen.getAllByRole("button", { name: "Remove project" })[1]);
  click(/Add Skill to Tools/);
  fireEvent.click(screen.getByTestId("remove-skill-1"));
  click(/Add Skill Category/);
  fireEvent.click(screen.getByTestId("remove-category-1"));
  expect(screen.getByText("1 skill")).toBeVisible();
  expect((await save()).technicalSkills).toEqual([
    {
      category: "Tools",
      skills: [
        {
          name: "SQL",
          expertiseLevel: "Expert",
          projects: [{ name: "Index", repositoryLink: "https://example.test/index" }],
        },
      ],
    },
  ]);
});

test("hobby edits upgrade only changed legacy strings and retain associated colors", async () => {
  await edit({ hobbies: ["Reading", "Running", "Hiking"] });
  change(screen.getByDisplayValue("Running"), "Walking");
  change(document.querySelectorAll('input[type="color"]')[1], "#098765");
  fireEvent.click(screen.getAllByRole("button", { name: "✕" })[2]);
  click(/Add Hobby/);
  change(screen.getAllByPlaceholderText("Hobby name")[2], "Sketching");
  expect((await save()).hobbies).toEqual([
    "Reading",
    { name: "Walking", color: "#098765" },
    { name: "Sketching", color: "#FAA307" },
  ]);
});

test("switching enrollment removes stale graduation dates and retains the selected coursework", async () => {
  await edit({ education: [{ relevantCoursework: ["Old"] }] });
  change(screen.getByLabelText("Institution"), "Sample University");
  change(screen.getByLabelText("Degree"), "BS");
  change(screen.getByLabelText("Field of Study"), "Math");
  change(screen.getByLabelText("Start Date"), "2024-08-01");
  change(screen.getByTestId("education-end-date-0"), "2025-04-01");
  fireEvent.click(screen.getByLabelText("Currently Enrolled"));
  change(screen.getByTestId("education-expected-grad-0"), "2027-05-01");
  enter(screen.getByPlaceholderText("Add course name"), " Analysis ");
  fireEvent.click(screen.getAllByText("×")[0]);
  expect((await save()).education).toEqual([
    {
      institution: "Sample University",
      degree: "BS",
      fieldOfStudy: "Math",
      startDate: "2024-08-01",
      endDate: "",
      isOngoing: true,
      expectedGradDate: "2027-05-01",
      relevantCoursework: ["Analysis"],
    },
  ]);
});

test("professional and leadership descriptions remain separate when adding credentials", async () => {
  await edit();
  change(screen.getByPlaceholderText(/Write your professional summary/), "Summary");
  click(/Professional Experience/);
  click(/Add Professional Experience/);
  change(screen.getByLabelText("Company"), "Example");
  change(screen.getByLabelText("Role/Title"), "Developer");
  change(screen.getByLabelText("Start Date"), "2024-03-01");
  change(screen.getByTestId("end-date-input"), "2025-04-01");
  change(screen.getByPlaceholderText(/Describe your responsibilities/), "Built software");
  click(/Technical Certifications/);
  click(/Add Technical Certification/);
  change(screen.getByLabelText("Certification Name"), "Certificate");
  click(/Leadership Experience/);
  click(/Add Leadership Experience/);
  change(screen.getByLabelText("Role"), "Coach");
  change(screen.getByLabelText("Section Subtitle"), "Mentoring");
  change(screen.getAllByPlaceholderText(/Describe your responsibilities/)[1], "**Coached** a team");
  expect(await save()).toMatchObject({
    professionalSummary: "Summary",
    professionalExperience: [
      {
        company: "Example",
        role: "Developer",
        startDate: "2024-03-01",
        endDate: "2025-04-01",
        description: "Built software",
      },
    ],
    technicalCertifications: [{ name: "Certificate" }],
    leadershipExperience: [{ role: "Coach", description: "**Coached** a team" }],
    leadershipSubtitle: "Mentoring",
  });
});

test("custom entry fields preserve multiline text while adding and removing achievements", () => {
  function Editor() {
    const [entry, setEntry] = useState({ items: ["Old"] });
    return (
      <EntryForm
        index={0}
        entry={entry}
        onChange={setEntry}
        fields={[
          { key: "summary", label: "Summary", type: "textarea" },
          { key: "items", label: "Achievements", type: "achievements" },
        ]}
      />
    );
  }
  render(<Editor />);
  change(screen.getByLabelText("Summary"), "First\nSecond");
  enter(screen.getByPlaceholderText("Add item"), "Shipped");
  fireEvent.click(screen.getAllByText("×")[0]);
  expect(screen.queryByText("Old")).toBeNull();
  expect(screen.getByText("Shipped")).toBeVisible();
  expect(screen.getByLabelText("Summary")).toHaveValue("First\nSecond");
});
