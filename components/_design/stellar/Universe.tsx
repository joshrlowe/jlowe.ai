import { useEffect, useRef, useState } from "react";
import type { Player, Stage } from "./player";
import styles from "./Portfolio.module.css";

export function Universe({ reading, stage }: { reading: boolean; stage: Stage }) {
  const initial = useRef(stage);
  const canvas = useRef<HTMLCanvasElement>(null);
  const player = useRef<Player | null>(null);
  const [ready, setReady] = useState<boolean | null>(null);
  const [paused, setPaused] = useState(false);
  useEffect(() => {
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let disposed = false;
    const update = () => setPaused(motion.matches);
    update();
    motion.addEventListener("change", update);
    import("./player")
      .then(({ createPlayer }) => {
        if (!disposed && canvas.current) {
          player.current = createPlayer(canvas.current, motion.matches, initial.current, setReady);
          if (!player.current) setReady(false);
        }
      })
      .catch((error) => {
        if (!disposed) setReady(false);
        console.warn("Using the static lens", error);
      });
    return () => {
      disposed = true;
      motion.removeEventListener("change", update);
      player.current?.dispose();
      player.current = null;
    };
  }, []);

  useEffect(() => player.current?.pause(paused || reading), [paused, reading, ready]);

  useEffect(() => player.current?.focus(stage), [stage, ready]);
  const label = paused ? "Play animation" : "Pause animation";
  return (
    <>
      <canvas
        aria-hidden="true"
        className={styles.sky}
        data-static={ready === false}
        ref={canvas}
        style={{ opacity: ready ? 1 : 0 }}
      />
      {ready && (
        <button
          className={styles.pause}
          type="button"
          aria-label={label}
          title={label}
          onClick={() => setPaused(!paused)}
        >
          <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <path d={paused ? "M7 4v16l13-8Z" : "M6 5h3.5v14H6zM14.5 5H18v14h-3.5z"} />
          </svg>
        </button>
      )}
    </>
  );
}
