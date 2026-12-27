import { act, fireEvent, render, screen } from "@testing-library/react";
import { Universe } from "@/components/_design/stellar/Universe";
import { createGraphics } from "@/components/_design/stellar/graphics";
import { flightEnd, flightStart } from "@/components/_design/stellar/flight";

jest.mock("@/components/_design/stellar/graphics", () => ({ createGraphics: jest.fn() }));

let motion, context, graphics, now, frame;
function tick(ms = 20) {
  now += ms;
  act(() => frame(now));
}

function scene(props = {}) {
  return (
    <main>
      <Universe stage="home" palette="aurora" reading={false} {...props} />
      <section />
    </main>
  );
}

async function mount() {
  const view = render(scene());
  const canvas = view.container.querySelector("canvas");
  canvas.getBoundingClientRect = () => new DOMRect(0, 0, 1000, 800);
  await act(async () => {});
  return { ...view, canvas };
}

beforeEach(() => {
  now = 1000;
  jest.spyOn(performance, "now").mockImplementation(() => now);
  requestAnimationFrame.mockImplementation((fn) => {
    frame = fn;
    return 1;
  });
  motion = Object.assign(new EventTarget(), { matches: false });
  matchMedia.mockReturnValue(motion);
  context = { isContextLost: () => false, getExtension: () => null };
  jest.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(() => context);
  graphics = { draw: jest.fn(), resize: jest.fn(), dispose: jest.fn(), setPalette: jest.fn() };
  createGraphics.mockReturnValue(graphics);
});

afterEach(() => {
  history.replaceState(null, "", "/");
  sessionStorage.clear();
});

test("the first flight survives a slow first frame, reveals the page, then allows replay", async () => {
  const { canvas, unmount } = await mount();
  expect(canvas).toHaveAttribute("data-entry", "flight");
  tick();
  expect(canvas).toHaveStyle({ opacity: "1" });
  tick(1200);
  expect(graphics.draw.mock.calls.at(-1)[7]).toBeCloseTo(flightStart + 0.1);
  const states = new Set();
  for (let i = 0; i < 60; i++) {
    tick(100);
    states.add(canvas.dataset.entry);
  }
  expect([...states]).toEqual(["flight", "reveal", "complete"]);
  expect(graphics.draw.mock.calls.at(-1)[7]).toBe(flightEnd);
  expect(sessionStorage.getItem("jlowe.arrival.played")).toBe("1");
  history.replaceState(null, "", "#contact");
  fireEvent.click(screen.getByRole("button", { name: "Replay intro" }));
  expect(location.hash).toBe("#home");
  expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: "instant" });
  expect(canvas).toHaveAttribute("data-entry", "flight");
  unmount();
  expect(graphics.dispose).toHaveBeenCalledTimes(1);
  const second = await mount();
  expect(second.canvas).toHaveAttribute("data-entry", "complete");
});

test("hash links skip the intro and reduced motion or reading pauses the scene", async () => {
  history.replaceState(null, "", "#about");
  const { canvas, rerender } = await mount();
  tick();
  expect(canvas).toHaveAttribute("data-entry", "complete");
  const initialTime = graphics.draw.mock.calls.at(-1)[0];
  rerender(scene({ reading: true }));
  tick(100);
  expect(graphics.draw.mock.calls.at(-1)[0]).toBe(initialTime);
  motion.matches = true;
  act(() => motion.dispatchEvent(new Event("change")));
  rerender(scene({ stage: "detail" }));
  tick(100);
  expect(graphics.draw.mock.calls.at(-1)[0]).toBe(initialTime);
  expect(graphics.draw.mock.calls.at(-1)[6]).toBe(2);
  rerender(scene());
  expect(screen.queryByRole("button")).toBeNull();
  motion.matches = false;
  act(() => motion.dispatchEvent(new Event("change")));
  expect(screen.getByRole("button", { name: "Replay intro" })).toBeVisible();
});

test("route changes interrupt flight and ease into a new camera position", async () => {
  const { canvas, rerender } = await mount();
  tick();
  rerender(scene({ stage: "about" }));
  expect(canvas).toHaveAttribute("data-entry", "complete");
  tick(340);
  expect(graphics.draw.mock.calls.at(-1)[3]).toBeCloseTo(0.5);
  tick(340);
  expect(graphics.draw.mock.calls.at(-1)[3]).toBe(1);
  expect(screen.queryByRole("button")).toBeNull();
});

test("context loss restores the chosen palette and renders again before showing the canvas", async () => {
  const { canvas, rerender } = await mount();
  tick();
  rerender(scene({ palette: "violet" }));
  const lost = new Event("webglcontextlost", { cancelable: true });
  fireEvent(canvas, lost);
  expect(lost.defaultPrevented).toBe(true);
  expect(canvas).toHaveAttribute("data-static", "true");
  expect(canvas).toHaveAttribute("data-entry", "complete");
  const restored = { ...graphics, setPalette: jest.fn(), draw: jest.fn() };
  createGraphics.mockReturnValue(restored);
  fireEvent(canvas, new Event("webglcontextrestored"));
  expect(restored.setPalette).toHaveBeenCalledWith("violet");
  expect(canvas).toHaveStyle({ opacity: "0" });
  tick();
  expect(restored.draw).toHaveBeenCalledTimes(1);
  expect(canvas).toHaveStyle({ opacity: "1" });
});

test("hiding the tab skips flight, then pointer input eases in and out after resuming", async () => {
  const { canvas } = await mount();
  tick();
  const hidden = jest.spyOn(document, "hidden", "get").mockReturnValue(true);
  fireEvent(document, new Event("visibilitychange"));
  expect(canvas).toHaveAttribute("data-entry", "complete");
  hidden.mockReturnValue(false);
  fireEvent(document, new Event("visibilitychange"));
  tick();
  const move = (pointerType) =>
    fireEvent(
      window,
      Object.assign(new MouseEvent("pointermove", { clientX: innerWidth, clientY: 0 }), {
        pointerType,
      })
    );
  move("touch");
  tick(60);
  expect(graphics.draw.mock.calls.at(-1)[1]).toBe(0);
  move("mouse");
  tick(60);
  const x = graphics.draw.mock.calls.at(-1)[1];
  expect(x).toBeGreaterThan(0);
  fireEvent.pointerLeave(document.documentElement);
  tick(60);
  expect(graphics.draw.mock.calls.at(-1)[1]).toBeLessThan(x);
});

test("blocked session storage skips flight and keeps manual replay working", async () => {
  jest.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw new Error("disabled");
  });
  jest.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw new Error("disabled");
  });
  const { canvas } = await mount();
  tick();
  fireEvent.click(screen.getByRole("button"));
  motion.matches = true;
  act(() => motion.dispatchEvent(new Event("change")));
  expect(canvas).toHaveAttribute("data-entry", "complete");
  expect(screen.queryByRole("button")).toBeNull();
});

test.each(["missing", "failed"])("uses the static background for %s WebGL", async (mode) => {
  const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
  if (mode === "missing") context = null;
  else
    createGraphics.mockImplementation(() => {
      throw new Error("shader error");
    });
  const { canvas } = await mount();
  expect(canvas).toHaveAttribute("data-static", "true");
  expect(canvas).toHaveAttribute("data-entry", "complete");
  expect(screen.queryByRole("button")).toBeNull();
  if (mode === "failed")
    expect(warn).toHaveBeenCalledWith("Using the still background", expect.any(Error));
});
