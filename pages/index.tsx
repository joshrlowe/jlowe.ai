import { featuredProjects } from "@/components/_design/stellar/work";
import { SelectedProjects } from "@/components/_design/stellar/SelectedProjects";
import { publishedProjects, projectPreview, type Preview } from "@/lib/stellarProjects";
import { getEmailConfig } from "@/lib/config";
import { getPortfolioCopy, landingDefaults, siteDefaults, type LandingCopy, type SiteCopy } from "@/lib/siteCopy";
import { useEffect, useState } from "react";
import Link from "next/link";
import SEO from "@/components/SEO";
import { Arrow, Profiles, PortfolioLayout } from "@/components/_design/stellar/Layout";
import { Contact } from "@/components/_design/stellar/Contact";
import styles from "@/components/_design/stellar/Portfolio.module.css";

export async function getStaticProps() {
  const copy = await getPortfolioCopy();
  const selected = featuredProjects(await publishedProjects(), copy.landing.selectedSlugs).map(
    projectPreview
  );
  return {
    props: { direct: !!getEmailConfig(), selected, site: copy.site, landing: copy.landing },
    revalidate: 60,
  };
}

function OrlandoClock({ city }: { city: string }) {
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
      {city} <span>{time}</span>
    </div>
  );
}

export default function Portfolio({
  direct,
  selected,
  site = siteDefaults,
  landing = landingDefaults,
}: {
  direct: boolean;
  selected: Preview[];
  site?: SiteCopy;
  landing?: LandingCopy;
}) {
  return (
    <>
      <SEO title={site.seoTitle} description={site.seoDescription} />
      <main className={styles.landing}>
        <section id="home" aria-labelledby="intro" className={styles.home}>
          <div className={styles.intro}>
            <h1 id="intro">{landing.name}</h1>
            <p className={styles.lead}>{landing.lead}</p>
            <div className={styles.roles}>
              <p>
                {landing.roleOne} <span>{landing.roleOneDetail}</span>
              </p>
              <p>
                {landing.roleTwo} <span>{landing.roleTwoDetail}</span>
              </p>
            </div>
            <div className={styles.actions}>
              <a className={styles.action} href="#projects">
                {landing.primaryCta} <Arrow direction="right" />
              </a>
              <a className={styles.secondary} href="#contact">
                {landing.secondaryCta} <Arrow />
              </a>
            </div>
          </div>
          <div className={styles.foot}>
            <Profiles site={site} />
            <a href="#about" aria-label="Scroll to explore" className={styles.scroll}>
              <Arrow direction="down" />
            </a>
            <OrlandoClock city={landing.city} />
          </div>
        </section>
        <section id="about" aria-labelledby="bio">
          <div className={styles.aboutBody}>
            <h2 id="bio">{landing.aboutHeading}</h2>
            <div>
              <p>{landing.aboutFirst}</p>
              <p>{landing.aboutSecond}</p>
              <Link className={styles.more} href="/about">
                {landing.aboutMore} <Arrow direction="right" />
              </Link>
            </div>
          </div>
        </section>
        <SelectedProjects projects={selected} />
        <Contact direct={direct} landing={landing} site={site} />
      </main>
    </>
  );
}

Portfolio.Layout = PortfolioLayout;
