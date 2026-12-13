import Link from "next/link";
import type { GetStaticPropsContext } from "next";
import { publishedProjects, type Project } from "@/lib/stellarProjects";
import { Arrow, PortfolioLayout } from "@/components/_design/stellar/Layout";
import { ProjectStory } from "@/components/_design/stellar/ProjectStory";
import SEO from "@/components/SEO";
import JsonLd from "@/components/JsonLd";
import { breadcrumbSchema, projectSchema } from "@/lib/seo/schema";
import { archiveDefaults, getPortfolioCopy, type ArchiveCopy } from "@/lib/siteCopy";
import styles from "@/components/_design/stellar/Interior.module.css";

export async function getStaticPaths() {
  const projects = await publishedProjects();
  return { paths: projects.map(({ slug }) => ({ params: { slug } })), fallback: "blocking" };
}
export async function getStaticProps({ params }: GetStaticPropsContext) {
  const [project] = await publishedProjects(String(params?.slug));
  if (!project) return { notFound: true, revalidate: 60 };
  const copy = await getPortfolioCopy();
  return { props: { project, site: copy.site, archive: copy.archive }, revalidate: 60 };
}

export default function ProjectPage({
  project,
  archive = archiveDefaults,
}: {
  project: Project;
  archive?: ArchiveCopy;
}) {
  const cover = project.image ? new URL(project.image, "https://jlowe.ai").href : undefined;
  return (
    <main className={styles.interior} key={project.slug}>
      <SEO
        title={`${project.title} — Josh Lowe`}
        description={project.summary}
        image={cover}
        url={`https://jlowe.ai/projects/${project.slug}`}
      />
      <JsonLd
        data={projectSchema({
          title: project.title,
          description: project.summary,
          slug: project.slug,
          image: cover,
          dateCreated: `${project.year}-01-01`,
        })}
        id="project"
      />
      <JsonLd
        data={breadcrumbSchema([
          { name: "Home", path: "/" },
          { name: "Projects", path: "/projects" },
          { name: project.title, path: `/projects/${project.slug}` },
        ])}
        id="breadcrumbs"
      />
      <Link href="/projects" className={styles.back}>
        <Arrow direction="right" /> {archive.heading}
      </Link>
      <ProjectStory project={project} />
      <div className={styles.end}>
        <Link href="/#projects">
          Selected projects <Arrow direction="right" />
        </Link>
        <Link href="/#contact">
          {archive.contactLink} <Arrow />
        </Link>
      </div>
    </main>
  );
}

ProjectPage.Layout = PortfolioLayout;
