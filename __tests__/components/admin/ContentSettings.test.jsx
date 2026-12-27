import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import CopySection from "@/components/admin/CopySection";
import ContactSettingsSection from "@/components/admin/ContactSettingsSection";

const mockToast = jest.fn();
const onError = jest.fn();
jest.mock("@/components/admin/ToastProvider", () => ({
  useToast: () => ({ showToast: mockToast }),
}));

const originalFetch = global.fetch;
beforeEach(() => {
  global.fetch = jest.fn();
});
afterEach(() => {
  global.fetch = originalFetch;
});
function respond(data, ok = true) {
  fetch.mockResolvedValueOnce({ ok, json: async () => data });
}

const change = (input, value) => fireEvent.change(input, { target: { value } });
const click = (name) => fireEvent.click(screen.getByRole("button", { name }));

test("a landing edit preserves existing content, fills defaults, and links to project ordering", async () => {
  respond({ content: { name: "Sample", email: "site@example.test" } });
  respond({});
  render(<CopySection pageKey="landing" onError={onError} />);
  expect(screen.getByText("Loading…")).toBeVisible();
  expect(await screen.findByRole("link", { name: /carousel order/ })).toHaveAttribute(
    "href",
    "/admin/projects"
  );
  expect(fetch).toHaveBeenCalledWith("/api/admin/page-content?pageKey=landing");
  change(screen.getByLabelText("Name"), "Updated");
  change(screen.getByLabelText("About First"), "A paragraph");
  click("Save");
  expect(screen.getByRole("button", { name: "Saving…" })).toBeDisabled();
  await waitFor(() => expect(mockToast).toHaveBeenCalledWith("Saved", "success"));
  const [url, request] = fetch.mock.calls[1];
  expect(url).toBe("/api/admin/page-content");
  expect(request.method).toBe("PUT");
  expect(JSON.parse(request.body)).toMatchObject({
    pageKey: "landing",
    content: {
      name: "Updated",
      aboutFirst: "A paragraph",
      email: "site@example.test",
      sendLabel: expect.any(String),
    },
  });
});

test("the biography editor can append and remove rows without overwriting other entries", async () => {
  const keep = { org: "Keep", role: "Role", dates: "2025", body: "Keep this" };
  respond({ content: { experience: [keep, { org: "Remove this" }] } });
  respond({});
  render(<CopySection pageKey="biography" onError={onError} />);
  const experience = within(await screen.findByRole("group", { name: "Experience" }));
  fireEvent.click(experience.getAllByRole("button", { name: "Remove" })[1]);
  click("Add Experience");
  const added = experience.getAllByLabelText("Org")[1];
  expect(added).toHaveValue("");
  change(added, "New org");
  change(experience.getAllByLabelText("Body")[1], "New body");
  click("Save");
  await waitFor(() => expect(mockToast).toHaveBeenCalledWith("Saved", "success"));
  const { content } = JSON.parse(fetch.mock.calls[1][1].body);
  expect(content.experience).toEqual([
    keep,
    { org: "New org", role: "", dates: "", body: "New body" },
  ]);
});

test("copy editor reports load and save errors and preserves unsaved text", async () => {
  fetch.mockRejectedValueOnce(new Error("offline"));
  respond({}, false);
  render(<CopySection pageKey="archive" onError={onError} />);
  change(await screen.findByLabelText("Heading"), "Edited");
  expect(onError).toHaveBeenCalledWith("Failed to load this section");
  click("Save");
  await waitFor(() => expect(onError).toHaveBeenCalledWith("Failed to save this section"));
  expect(mockToast).toHaveBeenCalledWith("Failed to save", "error");
  expect(screen.getByLabelText("Heading")).toHaveValue("Edited");
  expect(screen.getByRole("button", { name: "Save" })).toBeEnabled();
});

test("contact edits retain existing social links and submit trimmed carousel words in order", async () => {
  respond({
    emailAddress: "old@example.test",
    phoneNumber: "555-0100",
    heroWords: ["Old"],
    heroSubtitle: "Intro",
    socialMediaLinks: { github: "/old", linkedIn: "/unchanged" },
  });
  respond({});
  render(<ContactSettingsSection onError={onError} />);
  change(await screen.findByDisplayValue("old@example.test"), "new@example.test");
  change(screen.getByDisplayValue("555-0100"), "555-0101");
  change(screen.getByDisplayValue("Intro"), "Updated");
  change(screen.getByDisplayValue("/old"), "/new");
  click("×");
  const input = screen.getByPlaceholderText(/Add a word/);
  change(input, "  First   ");
  fireEvent.keyDown(input, { key: "Enter" });
  expect(input).toHaveValue("");
  change(input, "   ");
  click("Add");
  change(input, "Second");
  click("Add");
  expect(fetch).toHaveBeenCalledTimes(1);
  click("Save Settings");
  await waitFor(() => expect(mockToast).toHaveBeenCalledWith("Contact settings saved!", "success"));
  const [url, request] = fetch.mock.calls[1];
  expect(url).toBe("/api/admin/contact");
  expect(request.method).toBe("PUT");
  expect(JSON.parse(request.body)).toEqual({
    emailAddress: "new@example.test",
    phoneNumber: "555-0101",
    heroWords: ["First", "Second"],
    heroSubtitle: "Updated",
    socialMediaLinks: { github: "/new", linkedIn: "/unchanged" },
  });
});

test("contact settings fall back to default words and allow retries after a save error", async () => {
  respond({});
  respond({}, false);
  render(<ContactSettingsSection onError={onError} />);
  expect(await screen.findByText("Amazing")).toBeVisible();
  click("Save Settings");
  await waitFor(() => expect(onError).toHaveBeenCalledWith("Failed to save settings"));
  expect(mockToast).toHaveBeenCalledWith("Failed to save settings", "error");
  expect(screen.getByRole("button", { name: "Save Settings" })).toBeEnabled();
});

test("contact load errors surface to the caller without a write", async () => {
  fetch.mockRejectedValueOnce(new Error("offline"));
  render(<ContactSettingsSection onError={onError} />);
  await waitFor(() => expect(onError).toHaveBeenCalledWith("Failed to load contact data"));
  expect(fetch).toHaveBeenCalledTimes(1);
});
