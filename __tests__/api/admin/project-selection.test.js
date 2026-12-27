import selection from "@/pages/api/admin/projects/selection";
import prisma from "@/lib/prisma";
import { getToken } from "next-auth/jwt";
import { revalidatePaths } from "@/lib/revalidatePaths";
import { createMockRequest, createMockResponse, getStatusCode } from "../../setup/api-test-utils";

jest.mock("next-auth/jwt", () => ({ getToken: jest.fn() }));
jest.mock("@/lib/revalidatePaths", () => ({ revalidatePaths: jest.fn() }));
jest.mock("@/lib/utils/activityLogger", () => ({ logActivity: jest.fn() }));

const rows = [
  { id: "a", slug: "cinemr", featured: true, featuredOrder: 1 },
  { id: "b", slug: "pitch-recognition", featured: false, featuredOrder: null },
  { id: "c", slug: "nutrillava", featured: true, featuredOrder: 2 },
];
const previous = ["a", "c"];
beforeEach(() => {
  jest.clearAllMocks();
  prisma.$transaction.mockImplementation(async (callback) => callback(prisma));
  prisma.project.findMany.mockResolvedValue(rows);
});
async function save(ids, original = previous, role = "admin") {
  getToken.mockResolvedValue(role ? { role } : null);
  const req = createMockRequest({ method: "PUT", body: { ids, previous: original } });
  const res = createMockResponse();
  await selection(req, res);
  return getStatusCode(res);
}
test("only admins can change the homepage order", async () => {
  expect(await save([], previous, null)).toBe(401);
  expect(await save([], previous, "viewer")).toBe(403);
  expect(prisma.$transaction).not.toHaveBeenCalled();
});
test("saves membership and order together, then refreshes the homepage and archive", async () => {
  expect(await save(["b", "a"])).toBe(200);
  expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  expect(prisma.project.findMany).toHaveBeenCalledWith(
    expect.objectContaining({
      where: { status: { not: "Draft" }, slug: { not: null } },
    })
  );
  expect(prisma.project.update).toHaveBeenCalledTimes(3);
  for (const [id, rank] of [
    ["a", 2],
    ["b", 1],
    ["c", null],
  ]) {
    expect(prisma.project.update).toHaveBeenCalledWith({
      where: { id },
      data: { featured: rank !== null, featuredOrder: rank },
    });
  }
  expect(revalidatePaths).toHaveBeenCalledWith(expect.anything(), ["/", "/projects"]);
});
test("rejects duplicate, missing and stale projects without a partial save", async () => {
  expect(await save(null)).toBe(400);
  expect(await save(["a", "a"])).toBe(409);
  expect(await save(["b", "missing"])).toBe(409);
  expect(await save(["b", "a"], ["c", "a"])).toBe(409);
  expect(prisma.project.update).not.toHaveBeenCalled();
  expect(revalidatePaths).not.toHaveBeenCalled();
});
test("an intentional empty selection clears the carousel", async () => {
  expect(await save([])).toBe(200);
  expect(prisma.project.update).toHaveBeenCalledTimes(2);
});

test("advertises the supported method before beginning a transaction", async () => {
  getToken.mockResolvedValue({ role: "admin" });
  const res = { ...createMockResponse(), setHeader: jest.fn() };
  await selection(createMockRequest({ method: "GET" }), res);
  expect(getStatusCode(res)).toBe(405);
  expect(res.setHeader).toHaveBeenCalledWith("Allow", "PUT");
  expect(prisma.$transaction).not.toHaveBeenCalled();
});

test("distinguishes simultaneous edits from server errors and never revalidates a failed transaction", async () => {
  prisma.$transaction
    .mockRejectedValueOnce({ code: "P2034" })
    .mockRejectedValueOnce(new Error("offline"));
  expect(await save(["b"])).toBe(409);
  expect(await save(["b"])).toBe(500);
  expect(revalidatePaths).not.toHaveBeenCalled();
});
