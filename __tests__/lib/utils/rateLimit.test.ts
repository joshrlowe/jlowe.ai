/**
 * Tests for lib/utils/rateLimit.ts — Upstash sliding-window limiter.
 * Local runs allow the request when unconfigured or erroring.
 * Vercel production and preview reject the request instead.
 */

import type { NextApiRequest, NextApiResponse } from "next";

const limitMock = jest.fn();
const slidingWindowMock = jest.fn(() => "sliding-window-limiter");
const RatelimitMock = jest.fn(() => ({ limit: limitMock }));
(RatelimitMock as unknown as { slidingWindow: jest.Mock }).slidingWindow = slidingWindowMock;
const RedisMock = jest.fn();

jest.mock("@upstash/ratelimit", () => ({ Ratelimit: RatelimitMock }));
jest.mock("@upstash/redis", () => ({ Redis: RedisMock }));

import prisma from "@/lib/prisma";
import { checkRateLimit } from "@/lib/utils/rateLimit";

function makeReq(ip = "1.2.3.4"): NextApiRequest {
  return { headers: { "x-forwarded-for": ip }, socket: {} } as unknown as NextApiRequest;
}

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

const CONFIG = { maxRequests: 10, windowSeconds: 60, keyPrefix: "chat" };
const ORIGINAL_ENV = { ...process.env };

describe("checkRateLimit", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    delete process.env.VERCEL_ENV;
    process.env.UPSTASH_REDIS_REST_URL = "https://fake.upstash.io";
    process.env.UPSTASH_REDIS_REST_TOKEN = "token";
  });

  afterAll(() => {
    process.env = { ...ORIGINAL_ENV };
  });

  it("fails open (allows) when Upstash env vars are absent outside Vercel", async () => {
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;
    delete process.env.VERCEL_ENV;

    await expect(checkRateLimit(makeReq(), makeRes(), CONFIG)).resolves.toBe(true);
    expect(RedisMock).not.toHaveBeenCalled();
  });

  it.each(["Login", "Contact"] as const)(
    "uses the database for %s when Vercel has no Upstash",
    async (databaseFallback) => {
      process.env.VERCEL_ENV = "production";
      delete process.env.UPSTASH_REDIS_REST_URL;
      delete process.env.UPSTASH_REDIS_REST_TOKEN;
      const config = { ...CONFIG, maxRequests: 5, databaseFallback };
      const tx = {
        $executeRaw: jest.fn(),
        activityLog: {
          count: jest.fn().mockResolvedValueOnce(4).mockResolvedValueOnce(5),
          create: jest.fn(),
        },
      };
      const transaction = prisma.$transaction as jest.Mock;
      transaction
        .mockImplementationOnce((fn) => fn(tx))
        .mockImplementationOnce((fn) => fn(tx))
        .mockRejectedValueOnce(new Error("offline"));
      const res = makeRes();
      expect(await checkRateLimit(makeReq(), res, config)).toBe(true);
      expect(await checkRateLimit(makeReq(), res, config)).toBe(false);
      expect(res.statusCode).toBe(429);
      expect(tx.activityLog.create).toHaveBeenCalledTimes(1);
      expect(tx.activityLog.create).toHaveBeenCalledWith({
        data: {
          entityType: databaseFallback,
          entityId: expect.stringMatching(/^[a-f0-9]{16}$/),
          action: "attempt",
        },
      });
      expect(await checkRateLimit(makeReq(), res, config)).toBe(false);
      expect(res.statusCode).toBe(503);
      expect(RedisMock).not.toHaveBeenCalled();
    }
  );

  it.each(["production", "preview"])(
    "sends 429 when Upstash is absent on Vercel %s",
    async (vercelEnv) => {
      process.env.VERCEL_ENV = vercelEnv;
      delete process.env.UPSTASH_REDIS_REST_URL;
      delete process.env.UPSTASH_REDIS_REST_TOKEN;
      const res = makeRes();

      await expect(checkRateLimit(makeReq(), res, CONFIG)).resolves.toBe(false);

      expect(res.statusCode).toBe(429);
      expect(RedisMock).not.toHaveBeenCalled();
    }
  );

  it("allows the request when under the limit", async () => {
    limitMock.mockResolvedValueOnce({ success: true });
    const res = makeRes();

    await expect(checkRateLimit(makeReq("9.9.9.9"), res, CONFIG)).resolves.toBe(true);

    expect(RedisMock).toHaveBeenCalledWith({
      url: "https://fake.upstash.io",
      token: "token",
    });
    expect(slidingWindowMock).toHaveBeenCalledWith(10, "60 s");
    expect(RatelimitMock).toHaveBeenCalledWith(
      expect.objectContaining({ prefix: "chat", limiter: "sliding-window-limiter" })
    );
    expect(limitMock).toHaveBeenCalledWith("9.9.9.9");
    expect(res.statusCode).toBe(200);
  });

  it("sends 429 and returns false when over the limit", async () => {
    limitMock.mockResolvedValueOnce({ success: false });
    const res = makeRes();

    await expect(checkRateLimit(makeReq(), res, CONFIG)).resolves.toBe(false);

    expect(res.statusCode).toBe(429);
    expect(res.body).toEqual({ error: "Too many requests. Please try again later." });
  });

  it("defaults the key prefix to 'ratelimit'", async () => {
    limitMock.mockResolvedValueOnce({ success: true });

    await checkRateLimit(makeReq(), makeRes(), { maxRequests: 5, windowSeconds: 30 });

    expect(RatelimitMock).toHaveBeenCalledWith(expect.objectContaining({ prefix: "ratelimit" }));
  });

  it("fails open when the limiter throws outside Vercel", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    delete process.env.VERCEL_ENV;
    limitMock.mockRejectedValueOnce(new Error("redis down"));
    const res = makeRes();

    await expect(checkRateLimit(makeReq(), res, CONFIG)).resolves.toBe(true);

    expect(res.statusCode).toBe(200);
    expect(warn).toHaveBeenCalledWith("[rateLimit] check failed:", "redis down");
    warn.mockRestore();
  });

  it("sends 429 when the limiter throws on Vercel", async () => {
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    process.env.VERCEL_ENV = "preview";
    limitMock.mockRejectedValueOnce(new Error("redis down"));
    const res = makeRes();

    await expect(checkRateLimit(makeReq(), res, CONFIG)).resolves.toBe(false);

    expect(res.statusCode).toBe(429);
    expect(warn).toHaveBeenCalledWith("[rateLimit] check failed:", "redis down");
    warn.mockRestore();
  });
});
