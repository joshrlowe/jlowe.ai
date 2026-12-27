import { Langfuse } from "langfuse";
import { startTrace, scoreTrace } from "@/lib/observability/langfuse";

jest.mock("langfuse", () => ({ Langfuse: jest.fn() }));

const failure = () => {
  throw new Error("offline");
};
const client = { trace: jest.fn(), score: failure, flushAsync: failure };

beforeEach(() => {
  jest.replaceProperty(process, "env", {
    ...process.env,
    LANGFUSE_PUBLIC_KEY: "test",
    LANGFUSE_SECRET_KEY: "test",
  });
  jest.spyOn(console, "warn").mockImplementation(() => {});
  Langfuse.mockImplementation(() => client);
});

it("keeps requests usable when the SDK fails to initialize", async () => {
  Langfuse.mockImplementationOnce(failure);
  await jest.isolateModulesAsync(async () => {
    const isolated = await import("@/lib/observability/langfuse");
    const trace = await isolated.startTrace({ name: "example" });
    expect(trace.id).toBeNull();
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining("init failed"), "offline");
  });
});

it("returns safe defaults when trace or score creation fails", async () => {
  client.trace.mockImplementationOnce(failure);
  const trace = await startTrace({ name: "example" });
  expect(trace.id).toBeNull();
  await expect(scoreTrace({ traceId: "example", name: "feedback", value: 1 })).resolves.toBe(false);
  expect(console.warn).toHaveBeenCalledWith(expect.stringContaining("scoreTrace"), "offline");
});

it("isolates errors in spans, generations, updates and flushing from application code", async () => {
  const child = { end: failure, update: failure };
  client.trace.mockReturnValue({
    id: "trace",
    span: jest.fn().mockReturnValueOnce(child).mockImplementation(failure),
    generation: jest.fn().mockReturnValueOnce(child).mockImplementation(failure),
    update: failure,
  });
  const trace = await startTrace({ name: "chat" });
  expect(trace.id).toBe("trace");
  // Both broken SDK handles and failed handle creation should be safe to use.
  for (const name of ["initial", "retry"]) {
    const error = new Error("operation failed");
    const span = trace.span(name);
    span.end();
    span.fail(error);
    const gen = trace.generation({ name, model: "test", input: {} });
    gen.recordFirstToken();
    gen.recordUsage({ input: 1 });
    gen.end();
    gen.fail(error);
  }
  trace.end();
  await expect(trace.flush()).resolves.toBeUndefined();
  for (const operation of [
    "span.end",
    "generation.fail",
    "trace.span",
    "trace.generation",
    "flush",
  ]) {
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining(operation), "offline");
  }
});
