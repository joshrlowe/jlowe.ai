import type { NextApiRequest, NextApiResponse } from "next";
import prisma from "@/lib/prisma";
import { withAuth } from "@/lib/utils/authMiddleware";
import { handleApiError } from "@/lib/utils/apiErrorHandler";

async function handleGet(_req: NextApiRequest, res: NextApiResponse) {
  try {
    const [groups, recent] = await Promise.all([
      prisma.project.groupBy({
        by: ["status"],
        _count: { _all: true },
      }),
      prisma.project.findMany({
        orderBy: { updatedAt: "desc" },
        take: 5,
        select: { title: true, status: true, updatedAt: true },
      }),
    ]);

    let total = 0;
    let published = 0;
    let drafts = 0;
    for (const group of groups) {
      const count = group._count._all;
      total += count;
      if (group.status === "Published") published += count;
      else if (group.status === "Draft") drafts += count;
    }

    res.json({
      total,
      published,
      drafts,
      other: total - published - drafts,
      recent: recent.map((project) => ({
        title: project.title,
        status: project.status,
        updatedAt: project.updatedAt.toISOString(),
      })),
    });
  } catch (error) {
    handleApiError(error as Error, res);
  }
}

export default withAuth(handleGet);
