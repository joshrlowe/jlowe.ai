import React from "react";
import { render, screen, fireEvent, within, waitFor } from "@testing-library/react";
import { ProjectSelection } from "@/components/admin/projects/ProjectSelection";
import ToastProvider from "@/components/admin/ToastProvider";

const projects = [
  {
    id: "b",
    slug: "cinemr",
    title: "CineMR",
    status: "Completed",
    featured: true,
    featuredOrder: 2,
  },
  {
    id: "c",
    slug: "cross-model-apr-benchmark",
    title: "Code Repair Benchmark",
    status: "Completed",
    featured: true,
    featuredOrder: 1,
  },
  {
    id: "a",
    slug: "pitch-recognition",
    title: "Pitch Vision",
    status: "Completed",
    featured: false,
  },
  { id: "d", slug: "draft", title: "Draft work", status: "Draft", featured: true },
  { id: "e", title: "No page", status: "Completed" },
];
const onSaved = jest.fn();
const original = global.fetch;
const click = (name) => fireEvent.click(screen.getByRole("button", { name }));
beforeEach(() => {
  global.fetch = jest.fn().mockResolvedValue({ ok: true });
  onSaved.mockReset();
  render(
    <ToastProvider>
      <ProjectSelection projects={projects} onSaved={onSaved} />
    </ToastProvider>
  );
  click("Edit selection");
});
afterEach(() => {
  global.fetch = original;
});
test("restores Pitch Vision, CineMR and Code Repair Benchmark in order after explicit save", async () => {
  const items = () =>
    within(screen.getByRole("list", { name: "Carousel order" })).getAllByRole("listitem");
  expect(items()[0]).toHaveTextContent("Code Repair Benchmark");
  expect(screen.queryByText("Draft work")).toBeNull();
  expect(screen.queryByText("No page")).toBeNull();
  click("Restore defaults");
  expect(items()[0]).toHaveTextContent("Pitch Vision");
  expect(items()[1]).toHaveTextContent("CineMR");
  expect(items()[2]).toHaveTextContent("Code Repair Benchmark");
  expect(global.fetch).not.toHaveBeenCalled();
  click("Save selection");
  await waitFor(() => expect(onSaved).toHaveBeenCalledTimes(1));
  expect(global.fetch).toHaveBeenCalledWith(
    "/api/admin/projects/selection",
    expect.objectContaining({
      method: "PUT",
      body: JSON.stringify({ ids: ["a", "b", "c"], previous: ["c", "b"] }),
    })
  );
});
test("add, reorder and remove are reversible until saved", () => {
  fireEvent.change(screen.getByLabelText("Add a project"), { target: { value: "a" } });
  click("Move Pitch Vision up");
  click("Remove Code Repair Benchmark");
  expect(screen.getByRole("button", { name: "Move Pitch Vision up" })).toBeDisabled();
  click("Cancel");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(screen.queryByText("Pitch Vision")).toBeNull();
  expect(global.fetch).not.toHaveBeenCalled();
});
test("a network error preserves the draft until the editor closes it", async () => {
  global.fetch.mockRejectedValueOnce(new Error("offline"));
  click("Move Code Repair Benchmark down");
  click("Save selection");
  expect(await screen.findByRole("alert")).toHaveTextContent("Check your connection");
  expect(screen.getByRole("button", { name: "Move Code Repair Benchmark down" })).toBeDisabled();
  click("Close modal");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(onSaved).not.toHaveBeenCalled();
});

test("a save conflict leaves the draft order visible", async () => {
  global.fetch.mockResolvedValue({ ok: false, json: async () => ({ message: "Reload Projects" }) });
  click("Move CineMR up");
  click("Save selection");
  expect(await screen.findByRole("alert")).toHaveTextContent("Reload Projects");
  expect(screen.getByRole("button", { name: "Move CineMR up" })).toBeDisabled();
  expect(onSaved).not.toHaveBeenCalled();
});
