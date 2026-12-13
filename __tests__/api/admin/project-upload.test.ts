import type { NextApiRequest, NextApiResponse } from "next";
import endpoint from "@/pages/api/admin/project-upload";
import { getToken } from "next-auth/jwt";
import { handleUpload } from "@vercel/blob/client";
import { uploadPolicy, uploadProjectFile } from "@/lib/projectUpload";
import { upload } from "@vercel/blob/client";

jest.mock("next-auth/jwt", () => ({ getToken: jest.fn() }));
jest.mock("@vercel/blob/client", () => ({ handleUpload: jest.fn(), upload: jest.fn() }));

const previous = process.env.BLOB_READ_WRITE_TOKEN;
afterEach(() => {
  if (previous === undefined) delete process.env.BLOB_READ_WRITE_TOKEN;
  else process.env.BLOB_READ_WRITE_TOKEN = previous;
  jest.clearAllMocks();
});
async function post(role: string | null, path = "projects/cinemr.pdf") {
  process.env.BLOB_READ_WRITE_TOKEN = "test-only";
  (getToken as jest.Mock).mockResolvedValue(role ? { role } : null);
  (handleUpload as jest.Mock).mockImplementation(async ({ body, onBeforeGenerateToken }) =>
    onBeforeGenerateToken(body.payload.pathname)
  );
  const req = {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: { type: "blob.generate-client-token", payload: { pathname: path } },
  } as NextApiRequest;
  const res = {
    status: jest.fn().mockReturnThis(),
    setHeader: jest.fn(),
    json: jest.fn(),
    end: jest.fn(),
  } as unknown as NextApiResponse;
  await endpoint(req, res);
  return res;
}
test("limits direct upload grants to admins and project filenames", async () => {
  expect((await post(null)).status).toHaveBeenCalledWith(401);
  expect((await post("viewer")).status).toHaveBeenCalledWith(403);
  expect(handleUpload).not.toHaveBeenCalled();
  expect((await post("admin", "other/cinemr.pdf")).status).toHaveBeenCalledWith(400);
  expect((await post("admin")).json).toHaveBeenCalledWith(
    expect.objectContaining({
      allowedContentTypes: ["application/pdf"],
      maximumSizeInBytes: 25 * 1024 * 1024,
      allowOverwrite: false,
    })
  );
  expect(uploadPolicy("projects/cover.webp").allowedContentTypes).toEqual(["image/webp"]);
  expect(() => uploadPolicy("projects/file.html")).toThrow();
});
test("an 11.4 MiB PDF uses direct multipart upload and oversized or invalid files are rejected", async () => {
  const url = "https://test.public.blob.vercel-storage.com/cinemr.pdf";
  (upload as jest.Mock).mockResolvedValue({ url });
  const file = {
    name: "CineMR.pdf",
    type: "application/pdf",
    size: 11983547,
    slice: () => ({ text: async () => "%PDF-" }),
  } as unknown as File;
  expect(await uploadProjectFile(file)).toBe(url);
  expect(upload).toHaveBeenCalledWith(
    "projects/cinemr.pdf",
    file,
    expect.objectContaining({ multipart: true, handleUploadUrl: "/api/admin/project-upload" })
  );
  await expect(uploadProjectFile({ ...file, size: 26 * 1024 * 1024 } as File)).rejects.toThrow(
    "25 MiB"
  );
  await expect(
    uploadProjectFile({ ...file, slice: () => ({ text: async () => "HTML" }) } as unknown as File)
  ).rejects.toThrow("PDF");
  expect(upload).toHaveBeenCalledTimes(1);
});
