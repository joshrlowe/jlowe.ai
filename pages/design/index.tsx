import { getEmailConfig } from "@/lib/config";
import Head from "next/head";
import Link from "next/link";
import { Arrow, Profiles, PortfolioLayout } from "@/components/_design/stellar/Layout";
import { Contact } from "@/components/_design/stellar/Contact";
import styles from "@/components/_design/stellar/Portfolio.module.css";

const selected = [
  {
    slug: "cross-model-apr-benchmark",
    title: "Code Repair Benchmark",
    year: 2026,
    note: "Can seven language models fix each other’s bugs as well as their own?",
  },
  {
    slug: "ace-service-group",
    title: "Ace Service Group",
    year: 2025,
    note: "A contractor’s website with a dashboard for publishing jobs and tracking quote requests.",
  },
  {
    slug: "nutrillava",
    title: "NutriLLaVA",
    year: 2025,
    note: "A recipe planner tested on 40 fridge photos. A model upgrade raised success from 32.5% to 77.5%.",
  },
];

export function getStaticProps() {
  return { props: { direct: !!getEmailConfig() } };
}

export default function Portfolio({ direct }: { direct: boolean }) {
  return (
    <>
      <Head>
        <title>Josh Lowe — Machine Learning &amp; Software Engineering</title>
      </Head>
      <main className={styles.landing}>
        <section id="home" aria-labelledby="intro" className={styles.home}>
          <div className={styles.intro}>
            <p className={styles.kicker}>Machine learning &amp; software engineering</p>
            <h1 id="intro">
              Josh <em>Lowe</em>
            </h1>
            <p className={styles.lead}>
              I’m a computer science graduate student at UCF. I study how AI interprets cardiac MRI
              scans and fixes bugs in software.
            </p>
            <a className={styles.action} href="#projects">
              View projects <Arrow direction="right" />
            </a>
          </div>
          <div className={styles.foot}>
            <a href="#about" className={styles.scroll}>
              <Arrow direction="down" /> Scroll to explore
            </a>
            <Profiles />
          </div>
        </section>
        <section id="about" aria-labelledby="bio" className={styles.about}>
          <div className={styles.aboutBody}>
            <h2 id="bio">About me</h2>
            <p>
              I studied mathematics and computer science at Florida State. Now I work with cardiac
              MRI scans at UCF’s AI MIND Lab.
            </p>
            <p>
              I want to know how well a model can explain what it sees as the heart moves from one
              frame to the next.
            </p>
            <Link className={styles.more} href="/design/about">
              More about me <Arrow direction="right" />
            </Link>
          </div>
        </section>
        <section id="projects" aria-labelledby="projects-title" className={styles.projects}>
          <div className={styles.list}>
            <h2 id="projects-title">Selected projects</h2>
            <ul>
              {selected.map((project) => (
                <li key={project.slug}>
                  <Link href={"/design/projects/" + project.slug}>
                    <span className={styles.year}>{project.year}</span>
                    <span className={styles.name}>{project.title}</span>
                    <span className={styles.category}>{project.note}</span>
                    <Arrow />
                  </Link>
                </li>
              ))}
            </ul>
            <Link className={styles.more} href="/design/projects">
              Explore all projects <Arrow direction="right" />
            </Link>
          </div>
        </section>
        <Contact direct={direct} />
      </main>
    </>
  );
}

Portfolio.Layout = PortfolioLayout;
