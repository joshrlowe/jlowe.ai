import { useRef, useState, type MouseEvent } from "react";
import type { Resource } from "@/lib/projectContent";
import type { Project } from "@/lib/stellarProjects";
import { Arrow } from "./Layout";
import { ProjectPreview } from "./Preview";
import styles from "./ProjectStory.module.css";

function download(url: string) {
  const file = new URL(url);
  if (!file.hostname.endsWith(".public.blob.vercel-storage.com")) return null;
  file.searchParams.set("download", "1");
  return file.href;
}

export function ProjectStory({ project: p }: { project: Project }) {
  const reader = useRef<HTMLDialogElement>(null);
  const [reading, setReading] = useState<Resource | null>(null);
  function openPaper(event: MouseEvent<HTMLAnchorElement>, paper: Resource) {
    if (
      !download(paper.url) ||
      !reader.current?.showModal ||
      event.button ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey ||
      window.matchMedia("(max-width: 760px)").matches
    )
      return;
    event.preventDefault();
    setReading(paper);
    reader.current.showModal();
  }
  const review = p.category === "Literature review";
  const first = p.papers[0];
  const hasAside = p.collaborators.length > 0 || p.tools.length > 0;
  return (
    <article className={styles.story}>
      <div className={styles.hero}>
        <div>
          <small className={styles.year}>{p.years}</small>
          <h1 className={styles.title} data-long={p.title.length > 22}>
            {p.title}
          </h1>
          <p className={styles.headline}>{p.summary}</p>
          {(first || p.repo || p.demo) && (
            <div className={styles.links}>
              {first && (
                <a
                  href={first.url}
                  onClick={(event) => openPaper(event, first)}
                  target="_blank"
                  rel="noreferrer"
                >
                  Read paper <Arrow />
                </a>
              )}
              {p.repo && (
                <a href={p.repo} target="_blank" rel="noreferrer">
                  View code <Arrow />
                </a>
              )}
              {p.demo && (
                <a href={p.demo} target="_blank" rel="noreferrer">
                  {p.demo.includes("colab.") ? "Open notebook" : "Visit site"} <Arrow />
                </a>
              )}
            </div>
          )}
        </div>
        <ProjectPreview project={p} />
      </div>
      {(p.outcome || p.metric) && (
        <section className={styles.result}>
          {p.metric && (
            <div className={styles.stat}>
              <strong>{p.metric}</strong>
              {p.metricLabel && <span>{p.metricLabel}</span>}
            </div>
          )}
          {p.outcome && (
            <div>
              <h2 className={styles.label}>{review ? "Key finding" : "Outcome"}</h2>
              <p>{p.outcome}</p>
            </div>
          )}
        </section>
      )}
      <div className={styles.body}>
        <div>
          {p.contribution && (
            <section>
              <h2>{review ? "What I reviewed" : "My contribution"}</h2>
              <p>{p.contribution}</p>
            </section>
          )}
          {p.notes.length > 0 && (
            <section>
              <h2>{review ? "What the studies showed" : "Approach"}</h2>
              {p.notes.map((text, i) => (
                <p key={i}>{text}</p>
              ))}
            </section>
          )}
        </div>
        {hasAside && (
          <aside>
            {p.collaborators.length > 0 && (
              <div>
                <h2 className={styles.label}>
                  {p.papers.length || review ? "Coauthors" : "Collaborators"}
                </h2>
                <ul>
                  {p.collaborators.map((name, i) => (
                    <li key={i}>{name}</li>
                  ))}
                </ul>
              </div>
            )}
            {p.tools.length > 0 && (
              <div>
                <h2 className={styles.label}>Technologies</h2>
                <p>{p.tools.join(" · ")}</p>
              </div>
            )}
          </aside>
        )}
      </div>
      {p.gallery.length > 0 && (
        <section className={styles.gallery} aria-label="Project gallery">
          {p.gallery.map(({ url, alt, position }, i) => (
            <figure key={i}>
              <a href={url} target="_blank" rel="noreferrer">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={url}
                  loading="lazy"
                  alt={alt || p.title + " image " + (i + 2)}
                  style={{ objectPosition: position }}
                />
              </a>
              {alt && <figcaption>{alt}</figcaption>}
            </figure>
          ))}
        </section>
      )}
      {p.papers.length > 0 && (
        <section className={styles.documents}>
          <h2>{p.papers.length === 1 ? "Paper" : "Papers"}</h2>
          {p.papers.map((paper, i) => {
            const save = download(paper.url);
            return (
              <div key={i}>
                <a
                  href={paper.url}
                  onClick={(event) => openPaper(event, paper)}
                  target="_blank"
                  rel="noreferrer"
                >
                  <span>PDF</span>
                  {paper.title}
                  <Arrow />
                </a>
                {save && (
                  <a href={save} download aria-label={"Download " + paper.title}>
                    Download <Arrow direction="down" />
                  </a>
                )}
              </div>
            );
          })}
        </section>
      )}
      {p.papers.length > 0 && (
        <dialog
          ref={reader}
          className={styles.reader}
          aria-label="Paper reader"
          onClose={() => setReading(null)}
        >
          {reading && (
            <>
              <div>
                <a href={reading.url} target="_blank" rel="noreferrer">
                  Open separately <Arrow />
                </a>
                <button type="button" onClick={() => reader.current?.close()}>
                  Close
                </button>
              </div>
              <iframe title={reading.title} src={reading.url} />
            </>
          )}
        </dialog>
      )}
      {p.references.length > 0 && (
        <section className={styles.documents}>
          <h2>References</h2>
          {p.references.map((ref, i) => (
            <div key={i}>
              <a href={ref.url} target="_blank" rel="noreferrer">
                {ref.title}
                <Arrow />
              </a>
            </div>
          ))}
        </section>
      )}
    </article>
  );
}
