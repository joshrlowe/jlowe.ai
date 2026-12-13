import type { NextApiRequest, NextApiResponse } from "next";
import type { JWT } from "next-auth/jwt";
import prisma from "../../../lib/prisma";
import { createApiHandler } from "../../../lib/utils/apiRouteHandler";
import { withAuth, getUserIdFromToken } from "../../../lib/utils/authMiddleware";
import { handleApiError } from "../../../lib/utils/apiErrorHandler";
import { mapProjectStatus } from "../../../lib/utils/projectStatusMapper";
import { logActivity } from "../../../lib/utils/activityLogger";
import { validateAdminProjectData } from "../../../lib/utils/projectValidators";
import { transformTeamToTeamMembers } from "../../../lib/utils/projectTransformer";
import { buildProjectQuery } from "../../../lib/utils/queryBuilders";
import { inngest } from "../../../lib/jobs/client";
import { validateProjectContent, resources, projectImages } from "@/lib/projectContent";
import { revalidatePaths } from "../../../lib/revalidatePaths";
// buildOrderBy removed - not currently used

// Refactored: Extract Method - GET handler extracted with query builder
const handleGetRequest = async (req: NextApiRequest, res: NextApiResponse) => {
  try {
    const query = buildProjectQuery({
      where: {},
      orderBy: { updatedAt: "desc" },
      includeTeam: true,
    });

    const projects = await prisma.project.findMany({
      ...query,
      take: (query.take as number) || 100, // Add reasonable limit to prevent memory issues
    } as Parameters<typeof prisma.project.findMany>[0]);
    res.json(projects);
  } catch (error) {
    handleApiError(error as Error, res);
  }
};

// Refactored: Extract Method - POST handler extracted
const handlePostRequest = async (req: NextApiRequest, res: NextApiResponse, ...args: unknown[]) => {
  const token = args[0] as JWT;
  try {
    // Refactored: Extract Method - Validation extracted
    const validation = validateAdminProjectData(req.body);
    if (!validation.isValid) {
      return res.status(400).json({ message: validation.message || "Title and slug are required" });
    }

    const issue = validateProjectContent(req.body);
    if (issue) return res.status(400).json({ message: issue });

    const {
      title,
      slug,
      shortDescription,
      longDescription,
      contribution,
      outcome,
      metric,
      metricLabel,
      featuredOrder,
      papers,
      tags,
      techStack,
      links,
      images,
      backgroundImage,
      featured,
      status,
      startDate,
      releaseDate,
      metaTitle,
      metaDescription,
      ogImage,
      category,
      teamMembers,
    } = req.body;

    const userId = getUserIdFromToken(token);
    const mappedStatus = mapProjectStatus(status) || "Draft";

    // Refactored: Extract Method - Project creation data extracted
    const project = await prisma.project.create({
      data: {
        title,
        slug,
        shortDescription: shortDescription || "",
        longDescription: longDescription || "",
        description: shortDescription || "", // Legacy field
        tags: tags || [],
        techStack: techStack || [],
        links: links || {},
        repositoryLink: links?.github || null,
        teamMembers: { create: transformTeamToTeamMembers(teamMembers) },
        images: projectImages(images),
        papers: resources(papers),
        contribution: contribution || null,
        outcome: outcome || null,
        metric: metric || null,
        metricLabel: metricLabel || null,
        featuredOrder: featuredOrder ?? null,
        backgroundImage: backgroundImage || null,
        featured: featured || false,
        status: mappedStatus,
        startDate: startDate ? new Date(startDate) : new Date(),
        releaseDate: releaseDate ? new Date(releaseDate) : null,
        metaTitle: metaTitle || null,
        metaDescription: metaDescription || null,
        ogImage: ogImage || null,
        category: category || null,
      },
    });

    // Refactored: Extract Method - Activity logging extracted
    await logActivity({
      userId,
      entityType: "Project",
      entityId: project.id,
      projectId: project.id,
      action: "create",
      description: `Project "${project.title}" created`,
    });

    const createdProject = await prisma.project.findUnique({
      where: { id: project.id },
      include: { teamMembers: true },
    });

    try {
      await inngest.send({
        name: "content/project.upserted",
        data: { projectId: project.id },
      });
    } catch (emitErr) {
      console.warn("[projects] failed to emit project.upserted event:", (emitErr as Error).message);
    }

    if (project.slug && project.status !== "Draft") {
      await revalidatePaths(res, ["/", "/projects", `/projects/${project.slug}`]);
    }

    res.status(201).json(createdProject);
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") {
      return res.status(400).json({ message: "A project with this slug already exists" });
    }
    handleApiError(error as Error, res);
  }
};

// Refactored: Extract Method - Auth middleware and method routing extracted
export default withAuth(
  createApiHandler({
    GET: handleGetRequest,
    POST: handlePostRequest,
  })
);
