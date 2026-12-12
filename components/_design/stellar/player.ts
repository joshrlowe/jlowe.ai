import { traceRays } from "./rays";
import { Camera, Mesh, PlaneGeometry, Scene, ShaderMaterial, Vector2, WebGLRenderer } from "three";
import { atmosphere } from "./sky";

interface SceneSpec {
  shader: string;
}

export interface Player {
  pause: (value: boolean) => void;
  replay: () => void;
  dispose: () => void;
}

// One draw call. The CSS frame is the projected bounds of the subject,
// so the same optical model can be composed for wide and portrait screens.
export function createPlayer(
  canvas: HTMLCanvasElement,
  frame: HTMLDivElement,
  spec: SceneSpec,
  reducedMotion: boolean,
  setReady: (ready: boolean) => void
): Player | null {
  const context = canvas.getContext("webgl2", { alpha: false, antialias: false });
  if (!context) return null;
  const renderer = new WebGLRenderer({ canvas, context });
  const camera = new Camera();
  const world = new Scene();
  const uniforms = {
    uResolution: { value: new Vector2() },
    uOrigin: { value: new Vector2() },
    uRadius: { value: 1 },
    uPointer: { value: new Vector2() },
    uTime: { value: reducedMotion ? 5 : 0 },
    uRays: { value: traceRays() },
  };
  const material = new ShaderMaterial({
    uniforms,
    depthWrite: false,
    depthTest: false,
    vertexShader: "void main() { gl_Position = vec4(position.xy, 0., 1.); }",
    fragmentShader: atmosphere + spec.shader,
  });
  const plane = new PlaneGeometry(2, 2);
  const mesh = new Mesh(plane, material);
  mesh.frustumCulled = false;
  world.add(mesh);

  let disposed = false;
  let shown = false;
  let paused = reducedMotion;
  let request = 0;
  let last = 0;
  const pointer = new Vector2();

  function schedule() {
    if (!disposed && !request && !document.hidden && !context?.isContextLost()) {
      request = requestAnimationFrame(draw);
    }
  }
  function draw(now: number) {
    request = 0;
    const dt = last ? Math.min(0.1, (now - last) / 1000) : 0;
    last = now;
    if (!paused) {
      uniforms.uTime.value += dt;
      uniforms.uPointer.value.lerp(pointer, 1 - Math.exp(-dt * 4));
    }
    renderer.render(world, camera);
    if (!shown) {
      shown = true;
      setReady(true);
    }
    if (!paused) schedule();
  }

  function resize() {
    const screen = canvas.getBoundingClientRect();
    const box = frame.getBoundingClientRect();
    if (!screen.width || !screen.height) return;
    // Keep fine detail on high-DPI phones without shading an entire 4K display.
    const dpr = Math.min(devicePixelRatio, 2, Math.sqrt(2200000 / (screen.width * screen.height)));
    const width = Math.round(screen.width * dpr);
    const height = Math.round(screen.height * dpr);
    renderer.setSize(width, height, false);
    uniforms.uResolution.value.set(width, height);
    uniforms.uOrigin.value.set(
      (box.left + box.width / 2 - screen.left) * dpr,
      (screen.bottom - box.top - box.height / 2) * dpr
    );
    uniforms.uRadius.value = (box.width * dpr) / 2;
    schedule();
  }
  function onPointer(e: PointerEvent) {
    if (e.pointerType !== "touch")
      pointer.set((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2);
  }
  function onLeave() {
    pointer.set(0, 0);
  }
  function onVisibility() {
    last = 0;
    if (!document.hidden) schedule();
  }
  function onLost() {
    shown = false;
    setReady(false);
  }
  function onRestored() {
    last = 0;
    resize();
  }
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  observer.observe(frame);
  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("pointermove", onPointer);
  document.documentElement.addEventListener("pointerleave", onLeave);
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);
  resize();

  return {
    pause(value) {
      paused = value;
      last = 0;
      schedule();
    },
    replay() {
      paused = false;
      uniforms.uTime.value = 0;
      last = 0;
      schedule();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(request);
      observer.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pointermove", onPointer);
      document.documentElement.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      uniforms.uRays.value.dispose();
      plane.dispose();
      material.dispose();
      renderer.dispose();
    },
  };
}
