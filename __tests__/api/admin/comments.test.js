import { getToken } from "next-auth/jwt";
import prisma from "@/lib/prisma";
import { logActivity } from "@/lib/utils/activityLogger";
import comments from "@/pages/api/admin/comments";
import moderate from "@/pages/api/admin/comments/[id]";
import { createMockRequest, createMockResponse } from "../../setup/api-test-utils";

jest.mock("next-auth/jwt", () => ({ getToken: jest.fn() }));
jest.mock("@/lib/utils/activityLogger", () => ({ logActivity: jest.fn() }));

const reviewer = { email: "reviewer@example.test" };
beforeEach(() => getToken.mockResolvedValue(reviewer));

async function request(handler, query, body) {
  const res = createMockResponse();
  await handler(createMockRequest({ method: body ? "PATCH" : "GET", query, body }), res);
  return res;
}

test("anonymous requests cannot read the queue or change moderation", async () => {
  getToken.mockResolvedValue(null);
  expect((await request(comments)).statusCode).toBe(401);
  expect((await request(moderate, { id: "1" }, { moderationStatus: "approved" })).statusCode).toBe(
    401
  );
  expect(prisma.comment.findMany).not.toHaveBeenCalled();
  expect(prisma.comment.findUnique).not.toHaveBeenCalled();
  expect(logActivity).not.toHaveBeenCalled();
});

test("the review queue requests one extra row and resumes after the last returned comment", async () => {
  const items = [{ id: "c" }, { id: "b" }, { id: "a" }];
  prisma.comment.findMany.mockResolvedValueOnce(items).mockResolvedValueOnce(items.slice(2));
  const first = await request(comments, { limit: "2" });
  expect(prisma.comment.findMany).toHaveBeenCalledWith(
    expect.objectContaining({
      take: 3,
      where: { moderationStatus: "held" },
      orderBy: [{ moderatedAt: "desc" }, { createdAt: "desc" }, { id: "desc" }],
    })
  );
  expect(first.json).toHaveBeenCalledWith({
    tab: "held",
    items: items.slice(0, 2),
    nextCursor: "b",
  });
  const last = await request(comments, { limit: "2", cursor: "b" });
  expect(prisma.comment.findMany).toHaveBeenLastCalledWith(
    expect.objectContaining({
      cursor: { id: "b" },
      skip: 1,
      take: 3,
    })
  );
  expect(last.json).toHaveBeenCalledWith({ tab: "held", items: [{ id: "a" }], nextCursor: null });
});

test.each([
  [undefined, 51],
  ["0", 51],
  ["bad", 51],
  ["10000", 101],
])("bounds page size for limit %s", async (limit, take) => {
  prisma.comment.findMany.mockResolvedValueOnce([]);
  await request(comments, { tab: "rejected", limit });
  expect(prisma.comment.findMany).toHaveBeenCalledWith(
    expect.objectContaining({
      where: { moderationStatus: "rejected" },
      take,
    })
  );
});

test("invalid tabs, identifiers and moderation decisions never reach the database", async () => {
  expect((await request(comments, { tab: "all" })).statusCode).toBe(400);
  expect((await request(moderate, {}, { moderationStatus: "held" })).statusCode).toBe(400);
  expect((await request(moderate, { id: "1" }, { moderationStatus: "invalid" })).statusCode).toBe(
    400
  );
  expect(prisma.comment.findMany).not.toHaveBeenCalled();
  expect(prisma.comment.findUnique).not.toHaveBeenCalled();
});

test("a missing comment cannot be modified or recorded as moderated", async () => {
  prisma.comment.findUnique.mockResolvedValueOnce(null);
  expect((await request(moderate, { id: "1" }, { moderationStatus: "held" })).statusCode).toBe(404);
  expect(prisma.comment.update).not.toHaveBeenCalled();
  expect(logActivity).not.toHaveBeenCalled();
});

test.each([
  ["approved", true, undefined],
  ["held", false, "Review"],
  ["rejected", false, "Off topic"],
])(
  "keeps the legacy flag and audit log consistent when setting %s",
  async (moderationStatus, approved, reason) => {
    const previous = approved ? "held" : "approved";
    prisma.comment.findUnique.mockResolvedValueOnce({
      id: "1",
      postId: "post",
      moderationStatus: previous,
    });
    const res = await request(moderate, { id: "1" }, { moderationStatus, reason });
    expect(prisma.comment.update).toHaveBeenCalledWith({
      where: { id: "1" },
      data: { moderationStatus, approved, moderatedAt: expect.any(Date) },
    });
    expect(logActivity).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: reviewer.email,
        entityId: "1",
        action: "moderation_change",
        oldValue: { value: previous },
        newValue: { value: moderationStatus },
        metadata: { postId: "post", reason: reason ?? null },
      })
    );
    expect(res.json).toHaveBeenCalledWith({ id: "1", moderationStatus });
  }
);
