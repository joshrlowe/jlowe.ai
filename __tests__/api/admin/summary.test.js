import { getToken } from "next-auth/jwt";
import summary from "@/pages/api/admin/summary";
import prisma from "@/lib/prisma";
import { createMockRequest, createMockResponse } from "../../setup/api-test-utils";

jest.mock("next-auth/jwt", () => ({ getToken: jest.fn() }));

async function read(token = { role: "admin" }) {
  getToken.mockResolvedValue(token);
  const res = createMockResponse();
  await summary(createMockRequest(), res);
  return res;
}

test("anonymous readers cannot query project drafts or statistics", async () => {
  expect((await read(null)).statusCode).toBe(401);
  expect(prisma.project.groupBy).not.toHaveBeenCalled();
  expect(prisma.project.findMany).not.toHaveBeenCalled();
});

test("reports status totals and only the latest five titles, statuses and timestamps", async () => {
  prisma.project.groupBy.mockResolvedValueOnce([
    { status: "Published", _count: { _all: 4 } },
    { status: "Draft", _count: { _all: 2 } },
    { status: "Completed", _count: { _all: 3 } },
  ]);
  const updatedAt = new Date("2026-04-07T11:30:00Z");
  prisma.project.findMany.mockResolvedValueOnce([{ title: "Example", status: "Draft", updatedAt }]);
  const res = await read();
  expect(prisma.project.findMany).toHaveBeenCalledWith({
    orderBy: { updatedAt: "desc" },
    take: 5,
    select: { title: true, status: true, updatedAt: true },
  });
  expect(res.json).toHaveBeenCalledWith({
    total: 9,
    published: 4,
    drafts: 2,
    other: 3,
    recent: [{ title: "Example", status: "Draft", updatedAt: updatedAt.toISOString() }],
  });
});

test("returns an error instead of partial totals when one query fails", async () => {
  prisma.project.groupBy.mockRejectedValueOnce(new Error("offline"));
  expect((await read()).statusCode).toBe(500);
});
