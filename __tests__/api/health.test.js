import prisma from "@/lib/prisma";
import health from "@/pages/api/health";
test("readiness exposes no data or database errors, and cannot be cached", async () => {
  const res = {
    setHeader: jest.fn(),
    status: jest.fn().mockReturnThis(),
    json: jest.fn(),
    end: jest.fn(),
  };
  await health({ method: "POST" }, res);
  expect(res.status).toHaveBeenCalledWith(405);
  expect(prisma.$queryRaw).not.toHaveBeenCalled();
  prisma.$queryRaw.mockResolvedValueOnce([]).mockRejectedValueOnce(new Error("private"));
  for (const ok of [true, false]) {
    await health({ method: "GET" }, res);
    expect(res.status).toHaveBeenLastCalledWith(ok ? 200 : 503);
    expect(res.json).toHaveBeenLastCalledWith({ ok });
    expect(res.setHeader).toHaveBeenCalledWith("Cache-Control", "no-store");
  }
});
