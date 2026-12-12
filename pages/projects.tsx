import { useContext } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { projectPreview, publishedProjects, type Preview } from "@/lib/stellarProjects";
import { featuredProjects } from "@/components/_design/stellar/work";
import { ProjectsLink } from "@/components/_design/stellar/ProjectsLink";
import { Arrow, FeaturedProject, PortfolioLayout } from "@/components/_design/stellar/Layout";
import { ProjectPreview } from "@/components/_design/stellar/Preview";
import SEO from "@/components/SEO";
import JsonLd from "@/components/JsonLd";
import { collectionPageSchema } from "@/lib/seo/schema";
import { getPortfolioCopy, archiveDefaults, type ArchiveCopy } from "@/lib/siteCopy";
import styles from "@/components/_design/stellar/Interior.module.css";

export async function getStaticProps() {
  const copy = await getPortfolioCopy();
  const records = await publishedProjects();
  return {
    props: {
      projects: records.map(projectPreview),
      archive: copy.archive,
      site: copy.site,
      selectedSlugs: copy.landing.selectedSlugs,
    },
    revalidate: 60,
  };
}

export default function Projects({
  projects,
  archive = archiveDefaults,
  selectedSlugs,
}: {
  projects: Preview[];
  archive?: ArchiveCopy;
  selectedSlugs?: string[];
}) {
  const router = useRouter();
  const { slug } = useContext(FeaturedProject);
  const featured = slug ?? featuredProjects(projects, selectedSlugs)[0]?.slug;
  const categories = [...new Set(projects.map((x) => x.category))];
  const tools = [...new Set(projects.flatMap((x) => x.tools))].sort((a, b) => a.localeCompare(b));
  const category = categories.find((x) => x === router.query.category) ?? "";
  const tool = tools.find((x) => x === router.query.tool) ?? "";
  const results = projects.filter(
    (p) => (!category || category === p.category) && (!tool || p.tools.includes(tool))
  );
  function filter(category: string, tool: string) {
    const query = { ...(category ? { category } : {}), ...(tool ? { tool } : {}) };
    void router.replace({ pathname: router.pathname, query }, undefined, {
      shallow: true,
      scroll: false,
    });
  }
  return (
    <main className={styles.interior}>
      <SEO title={archive.seoTitle} description={archive.seoDescription} />
      <JsonLd
        data={collectionPageSchema({
          title: archive.heading,
          description: archive.seoDescription,
          path: "/projects",
          items: projects.map((project) => ({
            name: project.title,
            path: `/projects/${project.slug}`,
          })),
        })}
      />
      <ProjectsLink href="/#projects" className={styles.back}>
        <Arrow direction="right" /> {archive.backLabel}
      </ProjectsLink>
      <h1>{archive.heading}</h1>
      <div className={styles.filters}>
        <div role="group" aria-label="Category">
          {["", ...categories].map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={c === category}
              onClick={() => filter(c, tool)}
            >
              {c || "All"}
            </button>
          ))}
        </div>
        <select
          aria-label="Technology"
          value={tool}
          onChange={(e) => filter(category, e.target.value)}
        >
          <option value="">All technologies</option>
          {tools.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
        <span role="status">
          {results.length} {results.length === 1 ? "project" : "projects"}
        </span>
      </div>
      {!results.length && (
        <div className={styles.empty}>
          {archive.empty}
          <button type="button" onClick={() => filter("", "")}>
            {archive.clear} <Arrow direction="right" />
          </button>
        </div>
      )}
      <div className={styles.grid}>
        {results.map((project) => (
          <Link key={project.slug} className={styles.project} href={"/projects/" + project.slug}>
            <ProjectPreview project={project} featured={project.slug === featured} />
            <small>
              {project.year} · {project.category}
            </small>
            <h2>
              {project.title}
              <Arrow />
            </h2>
            <p>{project.summary}</p>
          </Link>
        ))}
      </div>
      <div className={styles.end}>
        <Link href="/#contact">
          {archive.contactLink} <Arrow />
        </Link>
      </div>
    </main>
  );
}

Projects.Layout = PortfolioLayout;
