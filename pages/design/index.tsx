import Head from "next/head";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import type { Player } from "@/components/_design/stellar/player";
import { scene } from "@/components/_design/stellar/scene";
import styles from "@/components/_design/stellar/Portfolio.module.css";

function Arrow({ diagonal = false }: { diagonal?: boolean }) {
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
    >
      <path d={diagonal ? "M5 19 19 5M6 5h13v13" : "M3 12h17m-7-7 7 7-7 7"} />
    </svg>
  );
}

function Animation({ other }: { other?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const player = useRef<Player | null>(null);
  const [ready, setReady] = useState(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let disposed = false;
    const updateMotion = () => {
      setPaused(motion.matches);
      player.current?.pause(motion.matches);
    };
    updateMotion();
    motion.addEventListener("change", updateMotion);

    async function start() {
      const { createPlayer } = await import("@/components/_design/stellar/player");
      if (disposed || !canvas.current || !frame.current) return;
      player.current = createPlayer(canvas.current, frame.current, scene, motion.matches, setReady);
    }
    start().catch(() => setReady(false));
    return () => {
      disposed = true;
      motion.removeEventListener("change", updateMotion);
      player.current?.dispose();
      player.current = null;
    };
  }, []);

  return (
    <>
      <div className={styles.frame} ref={frame} aria-hidden="true">
        {!ready && (
          <div className={styles.still} style={{ backgroundImage: `url(${scene.poster})` }} />
        )}
      </div>
      <canvas
        className={styles.sky}
        aria-hidden="true"
        ref={canvas}
        style={{ opacity: ready ? 1 : 0 }}
      />
      <div className={styles.controls} role="group" aria-label={scene.name}>
        <span className={styles.caption}>
          <span>{scene.number}</span>
          {scene.name}
        </span>
        {ready && (
          <>
            <button
              type="button"
              title="Replay opening"
              aria-label="Replay opening"
              onClick={() => {
                setPaused(false);
                player.current?.replay();
              }}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                stroke="currentColor"
                fill="none"
                strokeWidth="1.65"
                width="18"
                height="18"
              >
                <path d="M4 4v6h6M4.2 10a8 8 0 1 1 .4 5" />
              </svg>
            </button>
            <button
              type="button"
              title={paused ? "Play animation" : "Pause animation"}
              aria-label={paused ? "Play animation" : "Pause animation"}
              onClick={() => {
                player.current?.pause(!paused);
                setPaused(!paused);
              }}
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                width="18"
                height="18"
                fill="currentColor"
              >
                <path d={paused ? "M7 4v16l13-8Z" : "M6 5h4v14H6zM14 5h4v14h-4z"} />
              </svg>
            </button>
          </>
        )}
        {other && (
          <a
            href={other}
            title={`Switch to ${scene.alternate}`}
            aria-label={`Switch to ${scene.alternate}`}
          >
            <Arrow />
          </a>
        )}
      </div>
    </>
  );
}

export default function Portfolio() {
  return (
    <>
      <Head>
        <title>{`Josh Lowe · ${scene.name}`}</title>
      </Head>
      <main className={styles.portfolio}>
        <header className={styles.header}>
          <Link href="/design" aria-label="Josh Lowe home" className={styles.brand}>
            <svg width="42" height="42" viewBox="0 0 44 44" fill="none" aria-hidden="true">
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
            Josh Lowe
          </Link>
          <nav aria-label="Main">
            <Link href="/projects">Projects</Link>
            <Link href="/about">About</Link>
            <Link href="/articles">Articles</Link>
            <Link className={styles.contact} href="/contact">
              Contact <Arrow diagonal />
            </Link>
          </nav>
        </header>

        <div className={styles.copy}>
          <p className={styles.role}>AI / ML Engineer</p>
          <h1>
            I build AI
            <br />
            that <em>ships.</em>
          </h1>
          <p className={styles.bio}>
            I design search systems and test how well language models fix real software bugs.
          </p>
          <Link className={styles.primary} href="/projects">
            View projects <Arrow />
          </Link>
        </div>

        <div className={styles.social}>
          <a href="https://github.com/joshrlowe">
            GitHub <Arrow diagonal />
          </a>
          <a href="https://www.linkedin.com/in/joshrlowe">
            LinkedIn <Arrow diagonal />
          </a>
        </div>
        <Animation other={process.env.NEXT_PUBLIC_OTHER_PREVIEW} />
      </main>
    </>
  );
}
