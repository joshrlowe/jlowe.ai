import prisma from "@/lib/prisma";
import { revalidatePaths } from "@/lib/revalidatePaths";
import { saveProjectSelection } from "@/lib/saveProjectSelection";
import { getUserIdFromToken, withAuth } from "@/lib/utils/authMiddleware";
import { handleApiError } from "@/lib/utils/apiErrorHandler";
import { logActivity } from "@/lib/utils/activityLogger";

function isIdList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((id) => typeof id === "string" && id.length > 0);
}

export default withAuth(async (req, res, token) => {
  if (token.role !== "admin") return void res.status(403).end();
  if (req.method !== "PUT") {
    res.setHeader("Allow", "PUT");
    return void res.status(405).end();
  }
  const { ids, previous } = req.body ?? {};
  if (!isIdList(ids) || !isIdList(previous)) {
    return void res.status(400).json({ message: "Provide the current and new project order." });
  }
  try {
    const issue = await prisma.$transaction((tx) => saveProjectSelection(tx, ids, previous), {
      isolationLevel: "Serializable",
    });
    if (issue) return void res.status(409).json({ message: issue });
    await logActivity({
      userId: getUserIdFromToken(token),
      entityType: "Project",
      entityId: "homepage",
      action: "update",
      field: "featuredOrder",
      oldValue: previous,
      newValue: ids,
      description: "Updated selected projects on the homepage",
    });
    await revalidatePaths(res, ["/", "/projects"]);
    res.json({ ids });
  } catch (error) {
    if ((error as { code?: string }).code === "P2034") {
      return void res
        .status(409)
        .json({ message: "Another edit was saved. Reload Projects to see it." });
    }
    handleApiError(error as Error, res);
  }
});
