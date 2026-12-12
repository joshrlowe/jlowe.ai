/**
 * Public comments stay unpublished when moderation cannot score them.
 */

jest.mock("@/lib/moderation/comment", () => ({
  scoreComment: jest.fn(),
}));

jest.mock("@/lib/utils/rateLimit", () => ({
  checkRateLimit: jest.fn(async () => true),
}));

import type { NextApiRequest, NextApiResponse } from "next";
import { scoreComment } from "@/lib/moderation/comment";
import { ModerationError } from "@/lib/moderation/types";
import prisma from "@/lib/prisma";
import handler from "@/pages/api/comments";

function makeRes() {
  const res = {
    statusCode: 200,
    body: undefined as unknown,
    status(code: number) {
      this.statusCode = code;
      return this;
    },
    json(value: unknown) {
      this.body = value;
    },
  };
  return res as unknown as NextApiResponse & { statusCode: number; body: unknown };
}

describe("comments API moderation", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, "warn").mockImplementation(() => {});
    jest.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("stores a held comment when scoring throws and does not publish it", async () => {
    (scoreComment as jest.Mock).mockRejectedValue(
      new ModerationError("bedrock_failure", "bedrock down")
    );
    (prisma.post.findUnique as jest.Mock).mockResolvedValue({
      id: "post-1",
      title: "Getting Started",
      topic: "ai",
    });

    const req = {
      method: "POST",
      body: {
        postId: "post-1",
        authorName: "Ada",
        content: "hello",
      },
      headers: {},
      socket: {},
    } as unknown as NextApiRequest;
    const res = makeRes();

    await handler(req, res);

    expect(res.statusCode).toBe(201);
    expect(prisma.comment.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          moderationStatus: "held",
          approved: false,
          moderationModel: "error",
        }),
      })
    );

    (prisma.comment.findMany as jest.Mock).mockResolvedValue([]);
    const getReq = {
      method: "GET",
      query: { postId: "post-1" },
      headers: {},
      socket: {},
    } as unknown as NextApiRequest;
    const getRes = makeRes();

    await handler(getReq, getRes);

    expect(prisma.comment.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: expect.objectContaining({
          postId: "post-1",
          moderationStatus: "approved",
        }),
      })
    );
    expect(getRes.body).toEqual([]);
  });
});
