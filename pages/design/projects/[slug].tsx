import Head from "next/head";
import Link from "next/link";
import type { GetStaticPropsContext } from "next";
import { publishedProjects, type Project } from "@/lib/stellarProjects";
import { Arrow, PortfolioLayout } from "@/components/_design/stellar/Layout";
import { ProjectPreview } from "@/components/_design/stellar/Preview";
import styles from "@/components/_design/stellar/Interior.module.css";

export async function getStaticPaths() {
  const projects = await publishedProjects();
  return { paths: projects.map(({ slug }) => ({ params: { slug } })), fallback: "blocking" };
}
export async function getStaticProps({ params }: GetStaticPropsContext) {
  const [project] = await publishedProjects(String(params?.slug));
  if (!project) return { notFound: true, revalidate: 60 };
  return { props: { project }, revalidate: 60 };
}

export default function ProjectPage({ project }: { project: Project }) {
  return (
    <main className={styles.interior} key={project.slug}>
      <Head>
        <title>{project.title} — Josh Lowe</title>
      </Head>
      <Link href="/design/projects" className={styles.back}>
        <Arrow direction="right" /> All projects
      </Link>
      <article className={styles.detail}>
        <small>
          {project.year} · {project.category} · {project.status}
        </small>
        <h1>{project.title}</h1>
        <p className={styles.introduction}>{project.summary}</p>
        <div className={styles.links}>
          {project.repo && (
            <a href={project.repo}>
              View code <Arrow />
            </a>
          )}
          {project.demo && (
            <a href={project.demo}>
              {project.demo.includes("colab.") ? "Open notebook" : "Visit site"} <Arrow />
            </a>
          )}
        </div>
        <ProjectPreview project={project} />
        <div className={styles.body}>
          <div>
            {project.notes.map((text, i) => (
              <p key={i}>{text}</p>
            ))}
          </div>
          <aside>
            <h2>Technologies</h2>
            <p>{project.tools.join(", ")}</p>
          </aside>
        </div>
      </article>
      <div className={styles.end}>
        <Link href="/design#projects">
          Selected projects <Arrow direction="right" />
        </Link>
        <Link href="/design#contact">
          Get in touch <Arrow />
        </Link>
      </div>
    </main>
  );
}

ProjectPage.Layout = PortfolioLayout;
