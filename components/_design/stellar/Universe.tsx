import { useEffect, useRef, useState } from "react";
import type { Palette } from "./palettes";
import type { Entry, Player, Stage } from "./player";
import styles from "./Portfolio.module.css";

const introKey = "jlowe.arrival.played";

export function Universe({
  reading,
  stage,
  palette,
}: {
  reading: boolean;
  stage: Stage;
  palette: Palette;
}) {
  const initial = useRef(stage);
  const canvas = useRef<HTMLCanvasElement>(null);
  const player = useRef<Player | null>(null);
  const [entry, setEntry] = useState<Entry>(stage === "home" ? "pending" : "complete");
  const [ready, setReady] = useState<boolean | null>(null);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let play =
      initial.current === "home" && !motion.matches && !location.hash && window.scrollY === 0;
    let disposed = false;
    try {
      if (sessionStorage.getItem(introKey)) play = false;
    } catch {
      play = false;
    }
    if (!play) setEntry("complete");

    const update = () => {
      if (motion.matches) play = false;
      setPaused(motion.matches);
    };
    const change = (next: Entry) => {
      setEntry(next);
      if (next === "complete") {
        try {
          sessionStorage.setItem(introKey, "1");
        } catch {
          /* storage may be unavailable */
        }
      }
    };
    update();
    motion.addEventListener("change", update);
    import("./player")
      .then(({ createPlayer }) => {
        if (disposed || !canvas.current) return;
        play = play && !location.hash && window.scrollY === 0;
        player.current = createPlayer(
          canvas.current,
          motion.matches,
          initial.current,
          play,
          change,
          setReady
        );
        setEntry(player.current && play ? "flight" : "complete");
        if (!player.current) setReady(false);
      })
      .catch((error) => {
        if (!disposed) {
          setReady(false);
          setEntry("complete");
        }
        console.warn("Using the still background", error);
      });
    return () => {
      disposed = true;
      motion.removeEventListener("change", update);
      player.current?.dispose();
      player.current = null;
    };
  }, []);

  useEffect(() => player.current?.pause(paused || reading), [paused, reading, ready]);
  useEffect(() => player.current?.setPalette(palette), [palette, ready]);
  useEffect(() => player.current?.focus(stage), [stage, ready]);
  return (
    <>
      <canvas
        className={styles.sky}
        data-entry={entry}
        data-static={ready === false}
        ref={canvas}
        aria-hidden="true"
        style={{ opacity: ready ? 1 : 0 }}
      />
      {ready && stage === "home" && !paused && entry === "complete" && (
        <div className={styles.controls}>
          <button
            type="button"
            title="Replay intro"
            aria-label="Replay intro"
            onClick={() => {
              player.current?.replay();
            }}
          >
            <svg
              aria-hidden="true"
              width="17"
              height="17"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
            >
              <path d="M4 4v6h6M4.2 10a8 8 0 1 1 .4 5" />
            </svg>
          </button>
        </div>
      )}
    </>
  );
}
