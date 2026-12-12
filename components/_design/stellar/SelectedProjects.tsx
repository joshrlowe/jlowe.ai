import { useContext, useRef } from "react";
import Link from "next/link";
import type { Preview } from "@/lib/stellarProjects";
import { Arrow, FeaturedProject } from "./Layout";
import { ProjectPreview } from "./Preview";
import { ProjectsLink } from "./ProjectsLink";
import portfolio from "./Portfolio.module.css";
import styles from "./SelectedProjects.module.css";

export function SelectedProjects({ projects }: { projects: Preview[] }) {
  const { slug, select } = useContext(FeaturedProject);
  const current = Math.max(
    0,
    projects.findIndex((p) => p.slug === slug)
  );
  const total = projects.length;
  const origin = useRef<{ x: number; y: number } | null>(null);
  const links = useRef<(HTMLAnchorElement | null)[]>([]);

  function move(delta: number) {
    const next = (current + delta + total) % total;
    if (current === next) return;
    select(projects[next].slug);
    // Keep arrow-key navigation inside the newly visible slide.
    if (links.current[current] === document.activeElement)
      requestAnimationFrame(() => links.current[next]?.focus({ preventScroll: true }));
  }

  return (
    <section id="projects" className={styles.section} aria-labelledby="projects-title">
      <div
        className={styles.wrap}
        role="group"
        aria-roledescription="carousel"
        aria-labelledby="projects-title"
        onKeyDown={(event) => {
          if (total < 2 || event.metaKey || event.ctrlKey || event.altKey) return;
          if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
          event.preventDefault();
          move(event.key === "ArrowLeft" ? -1 : 1);
        }}
      >
        <div className={styles.top}>
          <h2 id="projects-title">Selected projects</h2>
          {total > 1 && (
            <div className={styles.controls}>
              <span aria-hidden="true">
                <strong>{String(current + 1).padStart(2, "0")}</strong> /{" "}
                {String(total).padStart(2, "0")}
              </span>
              <button type="button" aria-label="Previous project" onClick={() => move(-1)}>
                <Arrow direction="right" />
              </button>
              <button type="button" aria-label="Next project" onClick={() => move(1)}>
                <Arrow direction="right" />
              </button>
            </div>
          )}
        </div>
        <div
          className={styles.track}
          aria-live="polite"
          aria-atomic="false"
          onTouchStart={({ touches }) => {
            origin.current =
              touches.length === 1 ? { x: touches[0].clientX, y: touches[0].clientY } : null;
          }}
          onTouchCancel={() => {
            origin.current = null;
          }}
          onTouchEnd={({ changedTouches }) => {
            if (!origin.current || total < 2) return;
            const dx = changedTouches[0].clientX - origin.current.x;
            const dy = changedTouches[0].clientY - origin.current.y;
            origin.current = null;
            if (Math.abs(dx) > Math.max(40, Math.abs(dy) * 1.4)) move(dx < 0 ? 1 : -1);
          }}
        >
          {projects.map((project, index) => (
            <div
              key={project.slug}
              className={styles.slide}
              role="group"
              aria-roledescription="slide"
              aria-label={index + 1 + " of " + total}
              aria-hidden={index !== current}
            >
              <Link
                ref={(link) => {
                  links.current[index] = link;
                }}
                href={"/design/projects/" + project.slug}
                tabIndex={index === current ? 0 : -1}
                aria-label={"View project, " + project.title}
              >
                <ProjectPreview project={project} featured={index === current} />
                <div className={styles.details}>
                  <small>
                    {project.year} · {project.category}
                  </small>
                  <h3>{project.title}</h3>
                  <p>{project.summary}</p>
                  <span>
                    View project <Arrow />
                  </span>
                </div>
              </Link>
            </div>
          ))}
        </div>
        <div className={styles.footer}>
          {total > 1 && (
            <div role="group" aria-label="Choose a project" className={styles.steps}>
              {projects.map((project, index) => (
                <button
                  type="button"
                  key={project.slug}
                  aria-label={"Show " + project.title}
                  title={project.title}
                  aria-pressed={index === current}
                  onClick={() => move(index - current)}
                />
              ))}
            </div>
          )}
          <ProjectsLink className={portfolio.more} href="/design/projects">
            Explore all projects <Arrow direction="right" />
          </ProjectsLink>
        </div>
      </div>
    </section>
  );
}
