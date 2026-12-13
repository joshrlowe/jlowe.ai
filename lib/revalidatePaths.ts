import type { NextApiResponse } from "next";

export async function revalidatePaths(res: NextApiResponse, paths: string[]) {
  if (typeof res.revalidate !== "function") return;
  for (const path of [...new Set(paths)]) {
    try {
      await res.revalidate(path);
    } catch (error) {
      console.warn(`Failed to revalidate ${path}:`, (error as Error).message);
    }
  }
}
