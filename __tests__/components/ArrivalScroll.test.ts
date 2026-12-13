import { createPlayer, type Player } from "@/components/_design/stellar/player";
import { createGraphics } from "@/components/_design/stellar/graphics";

jest.mock("@/components/_design/stellar/graphics", () => ({ createGraphics: jest.fn() }));

describe("Arrival scroll camera", () => {
  const draw = jest.fn();
  let player: Player | null;
  let callback: FrameRequestCallback;
  let now = 0;
  const originalFrame = window.requestAnimationFrame;
  const originalScroll = window.scrollY;

  function tick(ms = 1000 / 60) {
    now += ms;
    callback(now);
    return draw.mock.calls.at(-1)?.[3] as number;
  }

  function scroll(y: number) {
    Object.defineProperty(window, "scrollY", { value: y, configurable: true });
    window.dispatchEvent(new Event("scroll"));
  }

  function start(y: number, still = false) {
    now = 1000;
    scroll(y);
    window.requestAnimationFrame = (fn) => {
      callback = fn;
      return 1;
    };
    const main = document.createElement("main");
    document.body.append(main);
    for (let i = 0; i < 4; i++) {
      const section = document.createElement("section");
      section.getBoundingClientRect = () => new DOMRect(0, i * 1000 - window.scrollY, 800, 1000);
      main.append(section);
    }
    const canvas = document.createElement("canvas");
    canvas.getBoundingClientRect = () => new DOMRect(0, 0, 800, 1000);
    canvas.getContext = jest
      .fn()
      .mockReturnValue({ isContextLost: () => false, getExtension: () => null });
    jest.mocked(createGraphics).mockReturnValue({
      draw,
      resize: jest.fn(),
      dispose: jest.fn(),
      setPalette: jest.fn(),
    });
    player = createPlayer(canvas, still, "home", false, jest.fn(), jest.fn());
    return tick();
  }

  afterEach(() => {
    player?.dispose();
    document.body.replaceChildren();
    window.requestAnimationFrame = originalFrame;
    scroll(originalScroll);
    draw.mockClear();
  });

  it.each(["ANGLE (Google, SwiftShader)", "llvmpipe (LLVM)"])(
    "uses the static scene on %s without compiling shaders",
    (renderer) => {
      const canvas = document.createElement("canvas");
      canvas.getContext = jest.fn().mockReturnValue({
        getExtension: () => ({ UNMASKED_RENDERER_WEBGL: 37446 }),
        getParameter: () => renderer,
      });
      jest.mocked(createGraphics).mockClear();
      expect(createPlayer(canvas, false, "home", true, jest.fn(), jest.fn())).toBeNull();
      expect(createGraphics).not.toHaveBeenCalled();
    }
  );

  it.each([60, 120])("interpolates sparse input at %i Hz and returns to idle", (hz) => {
    const ms = 1000 / hz;
    expect(start(0)).toBe(0);
    scroll(48);
    const first = tick(ms);
    const second = tick(ms);
    expect(first).toBeGreaterThan(0);
    expect(second).toBeGreaterThan(first);
    expect(second).toBeLessThan(0.048);
    for (let i = 0; i < hz / 2; i++) tick(ms);
    expect(tick(ms)).toBeCloseTo(0.048, 9);
    expect(draw.mock.calls.length).toBeLessThan(hz / 2);
  });

  it("keeps the eclipse close during a swipe and reverses immediately", () => {
    expect(start(3000)).toBe(3);
    scroll(2800);
    const before = tick();
    expect(before).toBeLessThanOrEqual(2.865);
    expect(tick()).toBeLessThan(before);
    scroll(3000);
    expect(tick()).toBeGreaterThan(before);
    for (let i = 0; i < 20; i++) expect(tick()).toBeLessThanOrEqual(3);
    expect(tick()).toBe(3);
  });

  it("snaps to distant anchors and respects reduced motion", () => {
    expect(start(0)).toBe(0);
    scroll(3000);
    expect(tick()).toBe(3);
    player?.pause(true);
    scroll(2950);
    expect(tick()).toBeCloseTo(2.95);
  });
});
