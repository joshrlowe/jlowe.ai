import Head from "next/head";
import { useEffect, useRef, useState } from "react";
import { Universe } from "@/components/_design/stellar/Universe";
import { work } from "@/components/_design/stellar/work";
import styles from "@/components/_design/stellar/Portfolio.module.css";

function Arrow({ direction = "out" }: { direction?: "out" | "down" | "up" | "right" }) {
  const paths = {
    out: "M5 19 19 5M6 5h13v13",
    down: "M12 2v20m-7-7 7 7 7-7",
    up: "M12 22V2m-7 7 7-7 7 7",
    right: "M2 12h20m-7-7 7 7-7 7",
  };
  return (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
    >
      <path d={paths[direction]} />
    </svg>
  );
}

function Profiles() {
  return (
    <div className={styles.profiles}>
      <a href="https://github.com/joshrlowe">
        GitHub <Arrow />
      </a>
      <a href="https://www.linkedin.com/in/joshrlowe">
        LinkedIn <Arrow />
      </a>
    </div>
  );
}

const sections = ["About", "Projects", "Contact"];

function Navigation() {
  const [active, setActive] = useState("home");
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) setActive(entry.target.id);
      },
      { rootMargin: "-40% 0px -50% 0px" }
    );
    document.querySelectorAll("main > section").forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, []);
  return (
    <header className={styles.header}>
      <a className={styles.brand} href="#home" aria-label="Josh Lowe, home">
        <svg width="38" height="38" viewBox="0 0 44 44" fill="none" aria-hidden="true">
          <ellipse
            cx="22"
            cy="22"
            rx="22"
            ry="8.2"
            transform="rotate(-38 22 22)"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path
            d="M22 2C24 18 25 20 39 22C25 24 24 26 22 42C20 26 19 24 5 22C19 20 20 18 22 2Z"
            fill="currentColor"
          />
        </svg>
        <span>jlowe.ai</span>
      </a>
      <nav aria-label="Main">
        {sections.map((name) => (
          <a
            key={name}
            href={"#" + name.toLowerCase()}
            aria-current={active === name.toLowerCase() ? "location" : undefined}
          >
            {name}
          </a>
        ))}
      </nav>
    </header>
  );
}

export default function Portfolio() {
  const [selected, setSelected] = useState<(typeof work)[number] | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!selected) return;
    dialog.current?.showModal();
    dialog.current?.scrollTo(0, 0);
  }, [selected]);
  return (
    <>
      <Head>
        <title>Josh Lowe — Machine Learning &amp; Software Engineering</title>
      </Head>
      <div className={styles.portfolio}>
        <Navigation />
        <Universe reading={!!selected} />
        <main>
          <section id="home" aria-labelledby="intro" className={styles.home}>
            <div className={styles.intro}>
              <p className={styles.kicker}>Machine learning &amp; software engineering</p>
              <h1 id="intro">
                Josh <em>Lowe</em>
              </h1>
              <p className={styles.lead}>
                I’m a computer science graduate student at UCF. I study how AI interprets cardiac
                MRI scans and fixes bugs in software.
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
                At UCF’s AI MIND Lab, I train vision-language models on cardiac MRI sequences. I
                want to know how well they can explain what they see as the heart moves from one
                frame to the next.
              </p>
              <p>
                Before grad school, I tested financial software at CSC. I wrote more than 35 test
                suites and found 17 critical defects before release.
              </p>
              <dl className={styles.timeline}>
                <div>
                  <dt>University of Central Florida</dt>
                  <dd>M.S. in Computer Science</dd>
                  <dd>Expected 2027</dd>
                </div>
                <div>
                  <dt>Florida State University</dt>
                  <dd>B.S. in Computer Science &amp; B.S. in Mathematics</dd>
                  <dd>2025</dd>
                </div>
                <div>
                  <dt>CSC</dt>
                  <dd>QA Engineering Intern</dd>
                  <dd>2023</dd>
                </div>
              </dl>
            </div>
          </section>
          <section id="projects" aria-labelledby="projects-title" className={styles.projects}>
            <div className={styles.list}>
              <h2 id="projects-title">Selected projects</h2>
              <ul>
                {work.map((project) => (
                  <li key={project.slug}>
                    <button
                      type="button"
                      aria-haspopup="dialog"
                      onClick={() => setSelected(project)}
                    >
                      <span className={styles.year}>{project.year}</span>
                      <span className={styles.name}>{project.name}</span>
                      <span className={styles.category}>{project.category}</span>
                      <Arrow />
                    </button>
                  </li>
                ))}
              </ul>
              <a className={styles.more} href="https://github.com/joshrlowe?tab=repositories">
                More on GitHub <Arrow />
              </a>
            </div>
          </section>
          <section id="contact" aria-labelledby="hello" className={styles.contact}>
            <h2 id="hello">
              Get in <em>touch</em>
            </h2>
            <a className={styles.email} href="mailto:joshlowe.cs@gmail.com">
              joshlowe.cs@gmail.com <Arrow />
            </a>
            <div className={styles.foot}>
              <Profiles />
              <a href="#home" className={styles.scroll}>
                Back to top <Arrow direction="up" />
              </a>
            </div>
          </section>
        </main>

        <dialog
          aria-labelledby="detail-title"
          ref={dialog}
          className={styles.reader}
          onClose={() => setSelected(null)}
          onClick={(event) => {
            if (event.target === event.currentTarget) event.currentTarget.close();
          }}
        >
          {selected && (
            <div>
              <button
                className={styles.close}
                type="button"
                onClick={() => dialog.current?.close()}
                aria-label="Close project"
              >
                <svg
                  width="22"
                  height="22"
                  aria-hidden="true"
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                >
                  <path d="M4 4l12 12M16 4 4 16" />
                </svg>
              </button>
              <p className={styles.kicker}>
                {selected.category} · {selected.year}
              </p>
              <h2 id="detail-title">{selected.name}</h2>
              <p className={styles.abstract}>{selected.summary}</p>
              {selected.notes.map((text) => (
                <p key={text}>{text}</p>
              ))}
              <p className={styles.tools}>{selected.tools}</p>
              <div className={styles.profiles}>
                {selected.github && (
                  <a href={selected.github}>
                    View code <Arrow />
                  </a>
                )}
                {selected.demo && (
                  <a href={selected.demo}>
                    Visit site <Arrow />
                  </a>
                )}
              </div>
            </div>
          )}
        </dialog>
      </div>
    </>
  );
}
