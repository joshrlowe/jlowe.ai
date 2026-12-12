import { getEmailConfig } from "@/lib/config";
import { useEffect, useState } from "react";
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

function OrlandoClock() {
  const [time, setTime] = useState("");
  useEffect(() => {
    const clock = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/New_York",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
      timeZoneName: "short",
    });
    const update = () => setTime(clock.format(new Date()));
    update();
    const id = window.setInterval(update, 10000);
    return () => window.clearInterval(id);
  }, []);
  return (
    <div className={styles.clock}>
      Orlando, FL <span>{time}</span>
    </div>
  );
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
            <h1 id="intro">Josh Lowe</h1>
            <p className={styles.lead}>Machine Learning &amp; Software Engineering</p>
            <div className={styles.roles}>
              <p>
                M.S. in Computer Science ’27 <span>University of Central Florida</span>
              </p>
              <p>
                Research Assistant <span>AI MIND Lab</span>
              </p>
            </div>
            <div className={styles.actions}>
              <a className={styles.action} href="#projects">
                Explore work <Arrow direction="right" />
              </a>
              <a className={styles.secondary} href="#contact">
                Get in touch <Arrow />
              </a>
            </div>
          </div>
          <div className={styles.foot}>
            <Profiles />
            <a href="#about" aria-label="Scroll to explore" className={styles.scroll}>
              <Arrow direction="down" />
            </a>
            <OrlandoClock />
          </div>
        </section>
        <section id="about" aria-labelledby="bio" className={styles.about}>
          <div className={styles.aboutBody}>
            <h2 id="bio">About me</h2>
            <div>
              <p>
                I train vision-language models to interpret cardiac MRI scans at UCF’s AI MIND Lab.
                I’m interested in how a model explains what it sees as the heart moves from frame to
                frame.
              </p>
              <p>
                Before grad school, I studied mathematics and computer science at Florida State and
                tested financial software at CSC.
              </p>
              <Link className={styles.more} href="/design/about">
                More about me <Arrow direction="right" />
              </Link>
            </div>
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
