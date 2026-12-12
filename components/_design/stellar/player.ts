import { createGraphics } from "./graphics";

export interface Player {
  pause: (value: boolean) => void;
  dispose: () => void;
}

export function createPlayer(
  canvas: HTMLCanvasElement,
  still: boolean,
  setReady: (ready: boolean) => void
): Player | null {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false });
  if (!gl) return null;
  let graphics = createGraphics(gl);
  const sections = [...document.querySelectorAll<HTMLElement>("main > section")];
  let stacked = false;
  let stops: number[] = [];
  let paused = still;
  let disposed = false,
    shown = false;
  let time = still || window.scrollY > 0 ? 3 : 0;
  let request = 0,
    last = 0,
    nextFrame = 0;
  let aimX = 0,
    aimY = 0,
    x = 0,
    y = 0;
  let movingUntil = 0;
  let budget = 1450000;
  let slowFrames = 0;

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
    const screen = canvas.getBoundingClientRect();
    if (!screen.width || !screen.height) return;
    stacked = getComputedStyle(canvas).getPropertyValue("--stacked").trim() === "1";
    const scale = Math.min(
      devicePixelRatio,
      1.75,
      Math.sqrt(budget / (screen.width * screen.height))
    );
    const width = Math.round(screen.width * scale);
    const height = Math.round(screen.height * scale);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    graphics.resize(width, height);
    stops = sections.map((el) => el.getBoundingClientRect().top + window.scrollY);
    invalidate();
  }

  // Only travel during the last viewport of a section. Long project lists
  // can grow without moving the next scene behind the text.
  function position() {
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
    const travel = position();
    const active = time < 1.2 || now < movingUntil;
    const interval = 1000 / (active ? 60 : travel < 0.85 ? 24 : 12);
    if (!paused && now + 1 < nextFrame) {
      schedule();
      return;
    }
    nextFrame = nextFrame ? Math.max(now, nextFrame + interval) : now + interval;
    const dt = last ? Math.min(0.12, (now - last) / 1000) : 0;
    last = now;
    if (!paused) {
      // Drop resolution only if throughput stays below the requested cadence.
      if (dt > Math.max(0.035, interval * 0.0015)) slowFrames++;
      else slowFrames = Math.max(0, slowFrames - 1);
      const pixels = canvas.width * canvas.height;
      if (slowFrames >= 8 && pixels > 620000) {
        budget = Math.max(560000, pixels * 0.68);
        slowFrames = 0;
        resize();
      }
      time += dt;
      const ease = 1 - Math.exp(-dt * 6);
      x += (aimX - x) * ease;
      y += (aimY - y) * ease;
    }
    graphics.draw(time, x, y, travel, stacked);
    if (!shown) {
      shown = true;
      setReady(true);
    }
    if (!paused) schedule();
  }

  function pointer(e: PointerEvent) {
    if (paused || e.pointerType === "touch" || window.scrollY >= stops[1]) return;
    aimX = (e.clientX / innerWidth) * 2 - 1;
    aimY = 1 - (e.clientY / innerHeight) * 2;
    movingUntil = performance.now() + 600;
  }
  function leave() {
    aimX = 0;
    aimY = 0;
  }
  function visibility() {
    last = nextFrame = 0;
    if (document.hidden) {
      cancelAnimationFrame(request);
      request = 0;
    } else schedule();
  }
  function lost(event: Event) {
    event.preventDefault();
    cancelAnimationFrame(request);
    request = 0;
    shown = false;
    setReady(false);
  }
  function restored() {
    if (!gl) return;
    graphics = createGraphics(gl);
    resize();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  sections.forEach((section) => observer.observe(section));
  document.addEventListener("visibilitychange", visibility);
  window.addEventListener("pointermove", pointer);
  window.addEventListener("scroll", invalidate, { passive: true });
  document.documentElement.addEventListener("pointerleave", leave);
  canvas.addEventListener("webglcontextlost", lost);
  canvas.addEventListener("webglcontextrestored", restored);
  resize();
  return {
    pause(value) {
      if (value === paused) return;
      paused = value;
      if (paused) time = Math.max(time, 1.2);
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
