import { featuredProjects } from "@/components/_design/stellar/work";
import { SelectedProjects } from "@/components/_design/stellar/SelectedProjects";
import { publishedProjects, projectPreview, type Preview } from "@/lib/stellarProjects";
import { getEmailConfig } from "@/lib/config";
import { useEffect, useState } from "react";
import Link from "next/link";
import SEO from "@/components/SEO";
import { Arrow, Profiles, PortfolioLayout } from "@/components/_design/stellar/Layout";
import { Contact } from "@/components/_design/stellar/Contact";
import styles from "@/components/_design/stellar/Portfolio.module.css";

export async function getStaticProps() {
  const selected = featuredProjects(await publishedProjects()).map(projectPreview);
  return { props: { direct: !!getEmailConfig(), selected }, revalidate: 60 };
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

export default function Portfolio({ direct, selected }: { direct: boolean; selected: Preview[] }) {
  return (
    <>
      <SEO
        title="Josh Lowe — Machine Learning & Software Engineering"
        description="AI/ML Engineer building production-grade intelligent systems. View my projects, experience, and technical expertise."
      />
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
        <section id="about" aria-labelledby="bio">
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
              <Link className={styles.more} href="/about">
                More about me <Arrow direction="right" />
              </Link>
            </div>
          </div>
        </section>
        <SelectedProjects projects={selected} />
        <Contact direct={direct} />
      </main>
    </>
  );
}

Portfolio.Layout = PortfolioLayout;
