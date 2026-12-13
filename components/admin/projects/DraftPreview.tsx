import type { ProjectFormData } from "./ProjectForm";
import type { Project } from "@/lib/stellarProjects";
import {
  imageUrl,
  paragraphs,
  projectImages,
  projectYears,
  resources,
  webUrl,
} from "@/lib/projectContent";
import { ProjectStory } from "@/components/_design/stellar/ProjectStory";
import { ProjectPreview } from "@/components/_design/stellar/Preview";
import portfolio from "@/components/_design/stellar/Portfolio.module.css";
import { defaultPalette, palettes } from "@/components/_design/stellar/palettes";
import type { CSSProperties } from "react";

export function DraftPreview({ form }: { form: ProjectFormData }) {
  const start = form.startDate ? new Date(form.startDate) : new Date();
  const end = form.releaseDate ? new Date(form.releaseDate) : null;
  const images = projectImages(form.images);
  const fallback = imageUrl(form.backgroundImage);
  const project: Project = {
    slug: form.slug,
    title: form.title || "Untitled",
    summary: form.shortDescription,
    year: start.getUTCFullYear(),
    years: projectYears(start, end, form.status),
    category: form.category,
    status: form.status,
    tools: form.techStack,
    notes: paragraphs(form.longDescription),
    repo: webUrl(form.links.github),
    demo: webUrl(form.links.live),
    image: images[0]?.url ?? fallback,
    fallback,
    imageAlt: images[0]?.alt ?? "",
    position: images[0]?.position ?? "center",
    gallery: images.slice(1),
    papers: resources(form.papers),
    references: resources(form.links.references),
    collaborators: form.teamMembers.map((member) => member.name),
    contribution: form.contribution,
    outcome: form.outcome,
    metric: form.metric,
    metricLabel: form.metricLabel,
    featured: form.featured,
    featuredOrder: form.featuredOrder,
  };
  return (
    <div
      className={portfolio.portfolio + " rounded-xl p-5"}
      style={{ "--accent": palettes[defaultPalette].accent } as CSSProperties}
    >
      <details className="mb-8">
        <summary className="mb-4 cursor-pointer">Archive card</summary>
        <div className="max-w-lg">
          <ProjectPreview project={project} featured={false} />
          <p className="mt-4 text-sm">{project.years}</p>
          <h3 className="text-xl">{project.title}</h3>
          <p>{project.summary}</p>
        </div>
      </details>
      <ProjectStory project={project} />
    </div>
  );
}
