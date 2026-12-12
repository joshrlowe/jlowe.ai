import Head from "next/head";
import Link from "next/link";
import { useRouter } from "next/router";
import { publishedProjects, type Preview } from "@/lib/stellarProjects";
import { Arrow, PortfolioLayout } from "@/components/_design/stellar/Layout";
import { ProjectPreview } from "@/components/_design/stellar/Preview";
import styles from "@/components/_design/stellar/Interior.module.css";

export async function getStaticProps() {
  const records = await publishedProjects();
  return {
    props: {
      projects: records.map(({ slug, title, summary, year, category, tools, image }) => ({
        slug,
        title,
        summary,
        year,
        category,
        tools,
        image,
      })),
    },
    revalidate: 60,
  };
}

export default function Projects({ projects }: { projects: Preview[] }) {
  const router = useRouter();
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
      <Head>
        <title>All projects — Josh Lowe</title>
      </Head>
      <Link href="/design#projects" className={styles.back}>
        <Arrow direction="right" /> Selected projects
      </Link>
      <h1>All projects</h1>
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
          No projects match both filters.
          <button type="button" onClick={() => filter("", "")}>
            Clear filters <Arrow direction="right" />
          </button>
        </div>
      )}
      <div className={styles.grid}>
        {results.map((project) => (
          <Link
            key={project.slug}
            className={styles.project}
            href={"/design/projects/" + project.slug}
          >
            <ProjectPreview project={project} />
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
        <Link href="/design#contact">
          Get in touch <Arrow />
        </Link>
      </div>
    </main>
  );
}

Projects.Layout = PortfolioLayout;
