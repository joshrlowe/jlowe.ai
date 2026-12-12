import Link from "next/link";
import SEO from "@/components/SEO";
import { Arrow, PortfolioLayout } from "@/components/_design/stellar/Layout";
import styles from "@/components/_design/stellar/Interior.module.css";

export default function About() {
  return (
    <main className={styles.interior}>
      <SEO
        title="About Josh Lowe"
        description="Learn about Josh Lowe — MS CS student at UCF, AI/ML researcher, and software engineer."
        url="https://jlowe.ai/about"
        type="profile"
      />
      <div className={styles.bio}>
        <Link className={styles.back} href="/#about">
          <Arrow direction="right" /> Introduction
        </Link>
        <h1>Josh Lowe</h1>
        <p className={styles.introduction}>
          I’m a computer science graduate student at the University of Central Florida. I work on
          machine learning and build software.
        </p>
        <p>
          I studied computer science and mathematics at Florida State. A software testing internship
          gave me a chance to put both subjects to work. Today I’m interested in the same question I
          asked then. What would it take to convince me that a system works?
        </p>
        <a className={styles.resume} download="Josh-Lowe-Resume.pdf" href="/josh-lowe-resume.pdf">
          Download résumé <Arrow direction="down" />
        </a>
        <section>
          <h2>Experience</h2>
          <div className={styles.position}>
            <h3>AI MIND Lab, UCF</h3>
            <small>Dec 2025 – Present</small>
            <strong>Research Assistant</strong>
            <p>
              I fine-tune vision-language models on cardiac cine MRI sequences. The ACDC dataset
              includes scans from 150 patients. I’m exploring how a model can describe the changes
              it sees across frames and explain its interpretation.
            </p>
          </div>
          <div className={styles.position}>
            <h3>CSC</h3>
            <small>May – Aug 2023</small>
            <strong>QA Engineer Intern</strong>
            <p>
              I wrote more than 35 test suites in Azure DevOps for CSC Connect and automated
              regression checks with Cypress. I found 17 critical defects before release.
            </p>
          </div>
        </section>
        <section>
          <h2>Education</h2>
          <div className={styles.position}>
            <h3>University of Central Florida</h3>
            <small>Expected May 2027</small>
            <strong>M.S. in Computer Science</strong>
          </div>
          <div className={styles.position}>
            <h3>Florida State University</h3>
            <small>Dec 2023</small>
            <strong>B.S. in Computer Science and B.S. in Mathematics</strong>
          </div>
        </section>
        <section>
          <h2>Technical skills</h2>
          <dl className={styles.skills}>
            <div>
              <dt>Machine learning</dt>
              <dd>Python, PyTorch, Hugging Face Transformers, Flower, scikit-learn</dd>
            </div>
            <div>
              <dt>Web development</dt>
              <dd>TypeScript, React, Next.js, FastAPI, Flask, PostgreSQL</dd>
            </div>
            <div>
              <dt>Systems &amp; testing</dt>
              <dd>C, Linux, Cypress, Playwright, Azure DevOps</dd>
            </div>
          </dl>
        </section>
        <section>
          <h2>Outside of work</h2>
          <p>
            I lift weights, read, follow Philadelphia sports, and take an interest in business. At
            Florida State I also spent time mentoring students, from helping them set academic goals
            to running résumé workshops.
          </p>
        </section>
        <div className={styles.end}>
          <Link href="/projects">
            Explore all projects <Arrow direction="right" />
          </Link>
          <Link href="/#contact">
            Get in touch <Arrow />
          </Link>
        </div>
      </div>
    </main>
  );
}
About.Layout = PortfolioLayout;
