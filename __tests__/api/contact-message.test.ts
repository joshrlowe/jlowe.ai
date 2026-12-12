import type { NextApiRequest, NextApiResponse } from "next";
import message from "@/pages/api/contact/message";
import { sendEmail } from "@/lib/email/resend";
import { checkRateLimit } from "@/lib/utils/rateLimit";

jest.mock("@/lib/email/resend", () => ({ sendEmail: jest.fn() }));
jest.mock("@/lib/utils/rateLimit", () => ({ checkRateLimit: jest.fn() }));

const env = process.env;
const example = { name: "Example", email: "visitor@example.com", message: "Hello!" };

async function post(body: unknown) {
  const req = {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
  } as NextApiRequest;
  const res = {
    setHeader: jest.fn(),
    status: jest.fn().mockReturnThis(),
    json: jest.fn(),
    end: jest.fn(),
  } as unknown as NextApiResponse;
  await message(req, res);
  return res;
}

describe("contact message", () => {
  beforeEach(() => {
    process.env = {
      ...env,
      RESEND_API_KEY: "mock",
      RESEND_FROM_EMAIL: "site@example.com",
      OWNER_EMAIL: "owner@example.com",
    };
    jest.resetAllMocks();
    jest.mocked(checkRateLimit).mockResolvedValue(true);
    jest.mocked(sendEmail).mockResolvedValue(true);
  });
  afterEach(() => {
    process.env = env;
  });
  it("sends plain text only to the configured owner", async () => {
    const res = await post({ ...example, to: "other@example.com" });
    expect(sendEmail).toHaveBeenCalledWith({
      to: "owner@example.com",
      replyTo: example.email,
      subject: "New message from jlowe.ai",
      text: "Example <visitor@example.com>\n\nHello!",
    });
    expect(res.status).toHaveBeenCalledWith(200);
  });
  it.each([
    {},
    { email: "invalid" },
    { name: "\n " },
    { message: "x".repeat(2001) },
    { website: "spam" },
    { email: "a@example.com,b@example.com" },
  ])("rejects invalid input %#", async (fields) => {
    const res = await post(Object.keys(fields).length ? { ...example, ...fields } : null);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(sendEmail).not.toHaveBeenCalled();
  });
  it("honors the rate limiter", async () => {
    jest.mocked(checkRateLimit).mockResolvedValue(false);
    await post(example);
    expect(sendEmail).not.toHaveBeenCalled();
  });
  it("does not confirm delivery without configuration", async () => {
    delete process.env.RESEND_API_KEY;
    const res = await post(example);
    expect(res.status).toHaveBeenCalledWith(503);
    expect(sendEmail).not.toHaveBeenCalled();
  });
  it("reports delivery failure", async () => {
    jest.mocked(sendEmail).mockResolvedValue(false);
    const res = await post(example);
    expect(res.status).toHaveBeenCalledWith(502);
  });
});
