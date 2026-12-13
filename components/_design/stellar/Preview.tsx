import Image from "next/image";
import { useState } from "react";
import type { Preview } from "@/lib/stellarProjects";
import styles from "./Interior.module.css";

const descriptions: Record<string, string> = {
  cinemr: "Illustration of a heart surrounded by cardiac imaging slices",
  "cross-model-apr-benchmark": "Illustration of a gold seam joining fractured code",
  "ace-service-group": "The Ace Service Group construction and home services homepage",
  "mia-mitigation-in-fed-learning": "An illuminated fingerprint representing training data privacy",
  nutrillava: "A refrigerator filled with fresh ingredients for meal planning",
  "pitch-recognition": "A baseball in flight over a pitcher’s mound under stadium lights",
  "doorkey-ppo": "A key and a locked door in a grid maze",
  powerinfer: "A close view of a processor with illuminated pathways",
  "visual-prompt-injections": "Overlapping image layers representing visual instructions",
  "world-models": "A branching road representing an agent’s possible paths",
  "barstool-scheduler": "Overhead view of seating around a table",
  "jlowe-ai": "The jlowe.ai homepage with a gravitational lens above Josh Lowe’s name",
  swesphere: "Two glass conversation bubbles floating above a phone",
  "c-shell": "A glowing command prompt on a vintage computer",
  "hacked-news": "Newspapers topped by an orange upvote symbol",
};

export function ProjectPreview({ project, featured }: { project: Preview; featured?: boolean }) {
  const [failed, setFailed] = useState<string[]>([]);
  const cover = "/images/projects/" + project.slug + ".webp";
  const fallback =
    project.fallback || (descriptions[project.slug] ? cover : "/images/arrival-stars.webp");
  const src =
    (project.image && !failed.includes(project.image) ? project.image : null) ||
    (!failed.includes(fallback) ? fallback : "/images/arrival-stars.webp");
  // The bundled covers are already compressed WebP assets. Serve them directly
  // so navigation never waits on an on-demand conversion of the same file.
  const bundledCover = src === cover && Boolean(descriptions[project.slug]);
  const alt =
    (src === project.image && project.imageAlt) ||
    (src === cover ? descriptions[project.slug] : "") ||
    project.title;
  return (
    <div className={styles.art} data-featured={featured} data-slug={project.slug}>
      <Image
        alt={featured === undefined ? alt : ""}
        style={{ objectPosition: project.position || "center" }}
        unoptimized={
          bundledCover ||
          (src.startsWith("https:") &&
            !new URL(src).hostname.endsWith(".public.blob.vercel-storage.com"))
        }
        fill
        sizes={
          featured === undefined
            ? "(max-width: 1000px) 90vw, 930px"
            : "(max-width: 760px) 90vw, (max-width: 1400px) 46vw, 660px"
        }
        src={src}
        onError={() => setFailed((old) => [...old, src])}
      />
    </div>
  );
}
