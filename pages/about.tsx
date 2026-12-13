import Link from "next/link";
import SEO from "@/components/SEO";
import { Arrow, PortfolioLayout } from "@/components/_design/stellar/Layout";
import { aboutDefaults, getPortfolioCopy, type AboutCopy } from "@/lib/siteCopy";
import styles from "@/components/_design/stellar/Interior.module.css";

export async function getStaticProps() {
  const copy = await getPortfolioCopy();
  return { props: { about: copy.about, site: copy.site }, revalidate: 60 };
}

export default function About({ about = aboutDefaults }: { about?: AboutCopy }) {
  return (
    <main className={styles.interior}>
      <SEO
        title={about.seoTitle}
        description={about.seoDescription}
        url="https://jlowe.ai/about"
        type="profile"
      />
      <div className={styles.bio}>
        <Link className={styles.back} href="/#about">
          <Arrow direction="right" /> {about.backLabel}
        </Link>
        <h1>{about.name}</h1>
        <p className={styles.introduction}>{about.introduction}</p>
        <p>{about.second}</p>
        {about.resumeHref && about.resumeHref !== "/josh-lowe-resume.pdf" && (
          <a className={styles.resume} download="Josh-Lowe-Resume.pdf" href={about.resumeHref}>
            {about.resumeLabel} <Arrow direction="down" />
          </a>
        )}
        <section>
          <h2>{about.experienceHeading}</h2>
          {about.experience.map((job) => (
            <div className={styles.position} key={job.org + job.dates}>
              <h3>{job.org}</h3>
              <small>{job.dates}</small>
              <strong>{job.role}</strong>
              <p>{job.body}</p>
            </div>
          ))}
        </section>
        <section>
          <h2>{about.educationHeading}</h2>
          {about.education.map((school) => (
            <div className={styles.position} key={school.org}>
              <h3>{school.org}</h3>
              <small>{school.dates}</small>
              <strong>{school.credential}</strong>
            </div>
          ))}
        </section>
        <section>
          <h2>{about.skillsHeading}</h2>
          <dl className={styles.skills}>
            {about.skills.map((skill) => (
              <div key={skill.name}>
                <dt>{skill.name}</dt>
                <dd>{skill.items}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section>
          <h2>{about.outsideHeading}</h2>
          <p>{about.outside}</p>
        </section>
        <div className={styles.end}>
          <Link href="/projects">
            {about.projectsLink} <Arrow direction="right" />
          </Link>
          <Link href="/#contact">
            {about.contactLink} <Arrow />
          </Link>
        </div>
      </div>
    </main>
  );
}
About.Layout = PortfolioLayout;
