// Exercise the singleton itself while leaving the database driver mocked.
const mockClient = jest.fn();
jest.mock("@prisma/client", () => ({ PrismaClient: mockClient }));

function loadClient() {
  let instance;
  jest.isolateModules(() => {
    instance = jest.requireActual("../../lib/prisma.ts").default;
  });
  return instance;
}

const previous = globalThis.prisma;
beforeEach(() => {
  delete globalThis.prisma;
  jest.replaceProperty(process, "env", {
    ...process.env,
    PRISMA_LOG_QUERIES: "false",
    NODE_ENV: "development",
  });
});
afterEach(() => {
  if (previous === undefined) delete globalThis.prisma;
  else globalThis.prisma = previous;
});

it("reuses the connection pool across development reloads without logging queries by default", () => {
  const first = loadClient();
  expect(loadClient()).toBe(first);
  expect(mockClient).toHaveBeenCalledTimes(1);
  expect(mockClient).toHaveBeenCalledWith({ log: ["error", "warn"] });
});

it("allows query logging only with an explicit development opt-in", () => {
  process.env.PRISMA_LOG_QUERIES = "true";
  loadClient();
  expect(mockClient).toHaveBeenCalledWith({ log: ["query", "error", "warn"] });
});

it("keeps production logs to errors and avoids sharing a global client", () => {
  process.env.NODE_ENV = "production";
  process.env.PRISMA_LOG_QUERIES = "true";
  loadClient();
  expect(mockClient).toHaveBeenCalledWith({ log: ["error"] });
  expect(globalThis.prisma).toBeUndefined();
});
