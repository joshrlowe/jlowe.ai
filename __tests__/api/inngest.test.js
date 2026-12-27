import { inngest } from "@/lib/jobs/client";
import { deleteSourceChunks } from "@/lib/rag/upsert";
import endpoint from "@/pages/api/inngest";

jest.mock("inngest/next", () => ({ serve: jest.fn((options) => options) }));
jest.mock("@/lib/jobs/client", () => ({
  inngest: { createFunction: jest.fn((config, handler) => ({ config, handler })) },
}));
jest.mock("@/lib/rag/upsert", () => ({ deleteSourceChunks: jest.fn() }));
jest.mock("@/lib/observability/langfuse", () => ({
  startTrace: async () => ({ span: () => ({ end: jest.fn() }), flush: jest.fn() }),
}));

it("routes registered project deletions through the indexing worker with the original step context", async () => {
  expect(endpoint.client).toBe(inngest);
  const worker = endpoint.functions.find((entry) => entry.config.id === "regenerate-embeddings");
  const name = "content/project.deleted";
  expect(worker.config.triggers).toContainEqual({ event: name });
  const step = { run: jest.fn((id, fn) => fn()) };
  deleteSourceChunks.mockResolvedValue({ deleted: 3 });
  await expect(
    worker.handler({ event: { name, data: { projectId: "demo" } }, step })
  ).resolves.toEqual({ kind: "deleted", deleted: 3 });
  expect(step.run).toHaveBeenCalledWith("delete-project-chunks", expect.any(Function));
  expect(deleteSourceChunks).toHaveBeenCalledWith("project", "demo");
});
