import type { NextApiRequest, NextApiResponse } from "next";
import message from "@/pages/api/contact/message";
import { allowContact } from "@/lib/email/contactLimit";
import { SESv2Client } from "@aws-sdk/client-sesv2";

jest.mock("@/lib/email/contactLimit", () => ({ allowContact: jest.fn() }));
jest.mock("@vercel/oidc-aws-credentials-provider", () => ({ awsCredentialsProvider: jest.fn() }));
jest.mock("@aws-sdk/client-sesv2", () => ({
  SESv2Client: jest.fn(),
  SendEmailCommand: jest.fn((input) => input),
}));

const send = jest.fn();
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
    process.env = { ...env, VERCEL: "1", CONTACT_AWS_ROLE_ARN: "preview-role" };
    jest.clearAllMocks();
    jest.mocked(allowContact).mockResolvedValue(true);
    jest.mocked(SESv2Client).mockImplementation(() => ({ send }) as unknown as SESv2Client);
    send.mockResolvedValue({ MessageId: "accepted" });
  });
  afterEach(() => {
    process.env = env;
  });
  it("sends plain text only to the configured owner", async () => {
    const res = await post({ ...example, to: "other@example.com", from: "other@example.com" });
    expect(send).toHaveBeenCalledWith({
      FromEmailAddress: "Josh Lowe Portfolio <contact@jlowe.ai>",
      Destination: { ToAddresses: ["joshlowe.cs@gmail.com"] },
      ReplyToAddresses: ["visitor@example.com"],
      Content: {
        Simple: {
          Subject: { Charset: "UTF-8", Data: "New message from jlowe.ai" },
          Body: { Text: { Charset: "UTF-8", Data: "Example <visitor@example.com>\n\nHello!" } },
        },
      },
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
    expect(send).not.toHaveBeenCalled();
  });
  it("honors the rate limiter", async () => {
    jest.mocked(allowContact).mockResolvedValue(false);
    await post(example);
    expect(send).not.toHaveBeenCalled();
  });
  it("does not confirm delivery without configuration", async () => {
    delete process.env.CONTACT_AWS_ROLE_ARN;
    delete process.env.RESEND_API_KEY;
    const res = await post(example);
    expect(res.status).toHaveBeenCalledWith(502);
    expect(send).not.toHaveBeenCalled();
  });
  it("reports delivery failure", async () => {
    send.mockResolvedValue({});
    const res = await post(example);
    expect(res.status).toHaveBeenCalledWith(502);
  });
});
