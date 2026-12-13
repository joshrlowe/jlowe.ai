import { defaultPalette, type Palette } from "./palettes";
import { flightEnd, flightStart, revealAt } from "./flight";
import { createGraphics } from "./graphics";

export type Stage = "home" | "about" | "projects" | "detail";
export type Entry = "pending" | "flight" | "reveal" | "complete";
export interface Player {
  replay: () => void;
  focus: (stage: Stage) => void;
  setPalette: (key: Palette) => void;
  pause: (value: boolean) => void;
  dispose: () => void;
}

export function createPlayer(
  canvas: HTMLCanvasElement,
  still: boolean,
  initial: Stage,
  playIntro: boolean,
  onEntry: (value: Entry) => void,
  setReady: (ready: boolean) => void
): Player | null {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false });
  if (!gl) return null;
  let graphics = createGraphics(gl);
  let palette = defaultPalette;
  let stage = initial;
  let sections: HTMLElement[] = [];
  let phase = (Date.now() / 1000) % 172800;
  let travel = 0,
    depth = 0;
  let startTravel = 0,
    startDepth = 0,
    transition = -Infinity;
  let stacked = false;
  let stops: number[] = [];
  let paused = still;
  let disposed = false,
    shown = false;
  let time = 0;
  let entry = playIntro ? flightStart : flightEnd;
  let lastEntryFrame: number | null = null;
  function skip() {
    if (entry === flightEnd) return;
    entry = flightEnd;
    onEntry("complete");
    invalidate();
  }
  let request = 0,
    last = 0,
    nextFrame = 0;
  let aimX = 0,
    aimY = 0,
    x = 0,
    y = 0;
  let movingUntil = 0;
  let budget = 1850000;
  let pixels = 0;
  let slowFrames = 0;
  let pendingResize = true;

  function schedule() {
    if (!disposed && !request && !document.hidden && !gl?.isContextLost()) {
      request = requestAnimationFrame(draw);
    }
  }
  function invalidate() {
    nextFrame = 0;
    schedule();
  }

  function resize() {
    pendingResize = true;
    invalidate();
  }

  // Changing canvas.width or height clears the backing store. Reallocate
  // inside the draw callback so the browser never presents an empty frame.
  function measure() {
    pendingResize = false;
    const screen = canvas.getBoundingClientRect();
    if (!screen.width || !screen.height) return;
    stacked = getComputedStyle(canvas).getPropertyValue("--stacked").trim() === "1";
    const area = screen.width * screen.height;
    // Full Retina backing store on a 16-inch MacBook Pro, with a 4K cap.
    const density = Math.min(devicePixelRatio, stacked ? 2 : Infinity, Math.sqrt(8400000 / area));
    const displayWidth = Math.round(screen.width * density);
    const displayHeight = Math.round(screen.height * density);
    if (canvas.width !== displayWidth || canvas.height !== displayHeight) {
      canvas.width = displayWidth;
      canvas.height = displayHeight;
    }
    const scale = Math.min(
      density,
      Math.sqrt((stacked ? Math.min(budget, 1200000) : budget) / area)
    );
    const width = Math.round(screen.width * scale);
    const height = Math.round(screen.height * scale);
    pixels = width * height;
    stops = sections.map((el) => el.getBoundingClientRect().top + window.scrollY);
    graphics.resize(width, height, (stops[1] || screen.height) / screen.height);
  }

  // Only travel during the last viewport of a section. Long project lists
  // can grow without moving the next scene behind the text.
  function position() {
    if (stage !== "home") return stage === "about" ? 1 : 2;
    const scroll = window.scrollY;
    const height = window.innerHeight;
    for (let i = 1; i < stops.length; i++) {
      if (scroll < stops[i]) {
        const span = i === 1 ? stops[i] : Math.min(height, stops[i] - stops[i - 1]);
        return i - Math.min(1, (stops[i] - scroll) / span);
      }
    }
    return stops.length - 1;
  }

  function draw(now: number) {
    request = 0;
    if (pendingResize) measure();
    const progress = paused ? 1 : Math.min(1, Math.max(0, (now - transition) / 680));
    const ease = progress * progress * (3 - 2 * progress);
    travel = startTravel + (position() - startTravel) * ease;
    const target = stage === "home" ? 0 : stage === "detail" ? 2 : 1;
    depth = startDepth + (target - startDepth) * ease;
    if (entry < flightEnd) {
      if (window.scrollY > 0 || stage !== "home" || paused) skip();
      else {
        // On a cold GPU the first frame can stall while the sky is baked.
        // Start from the frames the visitor sees, then use real time.
        const delta = lastEntryFrame === null ? 0 : (now - lastEntryFrame) / 1000;
        lastEntryFrame = now;
        const elapsed = Math.min(
          flightEnd,
          entry + (entry < flightStart + 0.4 ? Math.min(0.1, delta) : delta)
        );
        if (elapsed === flightEnd) onEntry("complete");
        else if (entry < revealAt && elapsed >= revealAt) onEntry("reveal");
        entry = elapsed;
      }
    }
    const active = entry < flightEnd || now < movingUntil || progress < 1;
    // An even 30 Hz at rest on phones avoids alternating two and three
    // display refreshes per frame on 60 Hz and 120 Hz panels.
    const quiet = depth > 0 || (travel > 0.9 && travel < 2.2);
    const interval = 1000 / (active ? 60 : quiet ? 12 : stacked ? 30 : 24);
    if (!paused && now + 1 < nextFrame) {
      schedule();
      return;
    }
    nextFrame = nextFrame ? Math.max(now, nextFrame + interval) : now + interval;
    const dt = last ? Math.min(0.12, (now - last) / 1000) : 0;
    last = now;
    if (!paused) {
      // Drop resolution only if throughput stays below the requested cadence.
      if (stacked && entry < flightEnd) slowFrames = 0;
      else if (dt > Math.max(0.035, interval * 0.0015)) slowFrames++;
      else slowFrames = Math.max(0, slowFrames - 1);
      if (slowFrames >= 8 && pixels > 620000) {
        budget = Math.max(560000, pixels * 0.68);
        slowFrames = 0;
        resize();
      }
      time += dt;
      phase += dt;
      const ease = 1 - Math.exp(-dt * 8);
      x += (aimX - x) * ease;
      y += (aimY - y) * ease;
    }
    graphics.draw(time, x, y, travel, stacked, phase, depth, entry);
    if (!shown) {
      shown = true;
      setReady(true);
    }
    if (!paused) schedule();
  }

  function pointer(e: PointerEvent) {
    if (paused || e.pointerType === "touch") return;
    aimX = (e.clientX / innerWidth) * 2 - 1;
    aimY = 1 - (e.clientY / innerHeight) * 2;
    // Keep the response smooth even on the quieter, lower frame-rate pages.
    movingUntil = performance.now() + 650;
    if (nextFrame > performance.now() + 17) invalidate();
  }
  function leave() {
    if (!paused && (aimX || aimY)) movingUntil = performance.now() + 650;
    aimX = 0;
    aimY = 0;
  }
  function visibility() {
    last = nextFrame = 0;
    if (document.hidden) {
      skip();
      cancelAnimationFrame(request);
      request = 0;
    } else schedule();
  }
  function lost(event: Event) {
    event.preventDefault();
    skip();
    cancelAnimationFrame(request);
    request = 0;
    shown = false;
    setReady(false);
  }
  function restored() {
    if (!gl) return;
    graphics = createGraphics(gl);
    graphics.setPalette(palette);
    resize();
  }
  const observer = new ResizeObserver(resize);
  function observePage() {
    observer.disconnect();
    sections = [...document.querySelectorAll<HTMLElement>("main > section")];
    observer.observe(canvas);
    sections.forEach((section) => observer.observe(section));
    resize();
  }
  document.addEventListener("visibilitychange", visibility);
  window.addEventListener("pointermove", pointer);
  window.addEventListener("scroll", invalidate, { passive: true });
  document.documentElement.addEventListener("pointerleave", leave);
  canvas.addEventListener("webglcontextlost", lost);
  canvas.addEventListener("webglcontextrestored", restored);
  observePage();
  return {
    setPalette(key) {
      if (palette === key) return;
      palette = key;
      graphics.setPalette(key);
      invalidate();
    },
    replay() {
      if (stage !== "home" || !shown) return;
      if (location.hash) history.replaceState(history.state, "", "#home");
      window.scrollTo({ top: 0, behavior: "instant" });
      lastEntryFrame = null;
      entry = flightStart;
      paused = false;
      onEntry("flight");
      invalidate();
    },
    focus(next) {
      if (next !== "home") skip();
      if (next === stage) return;
      startTravel = travel;
      startDepth = depth;
      transition = performance.now();
      stage = next;
      leave();
      observePage();
    },
    pause(value) {
      if (value === paused) return;
      paused = value;
      if (paused) skip();
      last = 0;
      invalidate();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(request);
      observer.disconnect();
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("pointermove", pointer);
      window.removeEventListener("scroll", invalidate);
      document.documentElement.removeEventListener("pointerleave", leave);
      canvas.removeEventListener("webglcontextlost", lost);
      canvas.removeEventListener("webglcontextrestored", restored);
      graphics.dispose();
    },
  };
}
