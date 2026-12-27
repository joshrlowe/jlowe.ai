import settings from "@/pages/api/site-settings";
import prisma from "@/lib/prisma";
import { createMockRequest, createMockResponse } from "../setup/api-test-utils";

async function read(method = "GET") {
  const res = createMockResponse();
  await settings(createMockRequest({ method }), res);
  return res;
}

test("the public settings query reads only fields intended for visitors", async () => {
  const row = { ownerName: "Example", siteName: "Demo" };
  prisma.siteSettings.findFirst.mockResolvedValueOnce(row);
  const res = await read();
  expect(prisma.siteSettings.findFirst).toHaveBeenCalledWith({
    select: {
      ownerName: true,
      siteName: true,
      footerText: true,
      footerTitle: true,
      navLinks: true,
      socials: true,
      seoDefaults: true,
    },
  });
  expect(res.json).toHaveBeenCalledWith(row);
});

test("the public route cannot update settings", async () => {
  expect((await read("PUT")).statusCode).toBe(405);
  expect(prisma.siteSettings.findFirst).not.toHaveBeenCalled();
  expect(prisma.siteSettings.update).not.toHaveBeenCalled();
});

test("empty settings get safe defaults but database errors are reported", async () => {
  prisma.siteSettings.findFirst
    .mockResolvedValueOnce(null)
    .mockRejectedValueOnce(new Error("offline"));
  const res = await read();
  expect(res.json).toHaveBeenCalledWith({
    ownerName: "",
    siteName: "jlowe.ai",
    footerText: "",
    footerTitle: "",
    navLinks: [],
    socials: {},
    seoDefaults: {},
  });
  expect((await read()).statusCode).toBe(500);
});
