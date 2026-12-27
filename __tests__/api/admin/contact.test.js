import { getServerSession } from "next-auth";
import prisma from "@/lib/prisma";
import { inngest } from "@/lib/jobs/client";
import updateContact from "@/pages/api/admin/contact";
import { createMockRequest, createMockResponse } from "../../setup/api-test-utils";

jest.mock("next-auth", () => ({ getServerSession: jest.fn() }));
jest.mock("@/pages/api/auth/[...nextauth]", () => ({ authOptions: {} }));
jest.mock("@/lib/jobs/client", () => ({ inngest: { send: jest.fn() } }));

const emailAddress = "contact@example.test";
beforeEach(() => getServerSession.mockResolvedValue({ user: { id: "editor" } }));

async function save(body, method = "PUT") {
  const res = { ...createMockResponse(), setHeader: jest.fn() };
  await updateContact(createMockRequest({ method, body }), res);
  return res;
}

test("requires a session, PUT, and an email before replacing any contact details", async () => {
  getServerSession.mockResolvedValueOnce(null);
  expect((await save({ emailAddress })).statusCode).toBe(401);
  const read = await save({}, "GET");
  expect(read.statusCode).toBe(405);
  expect(read.setHeader).toHaveBeenCalledWith("Allow", ["PUT"]);
  expect((await save({})).statusCode).toBe(400);
  expect((await save({ emailAddress: 42 })).statusCode).toBe(400);
  expect(prisma.contact.deleteMany).not.toHaveBeenCalled();
  expect(prisma.contact.create).not.toHaveBeenCalled();
  expect(inngest.send).not.toHaveBeenCalled();
});

test("persists custom fields and sends an event with no contact details", async () => {
  const data = {
    emailAddress,
    phoneNumber: "555-0100",
    socialMediaLinks: { github: "https://example.test/code" },
    heroWords: ["Test"],
    heroSubtitle: "Contact",
  };
  const res = await save(data);
  expect(res.json).toHaveBeenCalledWith(expect.objectContaining(data));
  expect(inngest.send).toHaveBeenCalledWith({ name: "content/contact.upserted", data: {} });
});

test("a notification failure does not discard a successful save", async () => {
  const warning = jest.spyOn(console, "warn").mockImplementation(() => {});
  inngest.send.mockRejectedValueOnce(new Error("offline"));
  const res = await save({ emailAddress });
  expect(res.statusCode).toBe(200);
  expect(res.json).toHaveBeenCalledWith(
    expect.objectContaining({
      emailAddress,
      phoneNumber: null,
      socialMediaLinks: null,
      heroSubtitle: null,
      heroWords: expect.any(Array),
    })
  );
  expect(warning).toHaveBeenCalled();
});

test("a database failure returns an error without triggering a refresh", async () => {
  prisma.contact.create.mockRejectedValueOnce(new Error("unavailable"));
  const res = await save({ emailAddress });
  expect(res.statusCode).toBe(500);
  expect(res.json).toHaveBeenCalledWith({ message: "Failed to update contact settings" });
  expect(inngest.send).not.toHaveBeenCalled();
});
