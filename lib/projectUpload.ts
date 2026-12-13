export const paperLimit = 25 * 1024 * 1024;
export const imageLimit = 10 * 1024 * 1024;
const mime = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
};

export function uploadPolicy(path: string) {
  const match = /^projects\/[a-z0-9-]{1,100}\.(pdf|jpg|png|webp|gif)$/.exec(path);
  if (!match) throw new Error("Invalid project filename");
  const ext = match[1] as keyof typeof mime;
  return {
    allowedContentTypes: [mime[ext]],
    maximumSizeInBytes: ext === "pdf" ? paperLimit : imageLimit,
    addRandomSuffix: true,
    allowOverwrite: false,
  };
}

export async function uploadProjectFile(file: File, progress?: (percent: number) => void) {
  const ext = Object.entries(mime).find(([, type]) => type === file.type)?.[0];
  if (!ext) throw new Error("Choose a PDF, JPEG, PNG, GIF or WebP file.");
  const base = file.name
    .replace(/\.[^.]+$/, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .slice(0, 100);
  const path = "projects/" + (base || "document") + "." + ext;
  const { maximumSizeInBytes } = uploadPolicy(path);
  if (!file.size || file.size > maximumSizeInBytes) {
    throw new Error("Choose a nonempty file up to " + maximumSizeInBytes / 1024 / 1024 + " MiB.");
  }
  if (ext === "pdf" && !(await file.slice(0, 5).text()).startsWith("%PDF-")) {
    throw new Error("This file does not appear to be a PDF.");
  }
  const { upload } = await import("@vercel/blob/client");
  const result = await upload(path, file, {
    access: "public",
    contentType: file.type,
    handleUploadUrl: "/api/admin/project-upload",
    multipart: file.size > 5 * 1024 * 1024,
    onUploadProgress: ({ percentage }) => progress?.(Math.round(percentage)),
  });
  return result.url;
}
