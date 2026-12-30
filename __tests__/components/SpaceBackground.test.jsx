import { act, fireEvent, render, renderHook } from "@testing-library/react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { axe } from "jest-axe";
import { PerspectiveCamera } from "three";
import SpaceBackground from "@/components/SpaceBackground";
import CameraController from "@/components/SpaceBackground/CameraController";
import CosmicStarfield from "@/components/SpaceBackground/CosmicStarfield";
import {
  ANIMATION_COMPLETE_DELAY,
  RING_CONVERGE_DURATION,
  FLASH_TRIGGER_DELAY,
} from "@/components/SpaceBackground/constants";

// Use Three's CPU geometry and vectors instead of the global no-op module mock.
jest.mock("three", () => jest.requireActual("../../node_modules/three/build/three.module.js"));

// Stop at the WebGL boundary. Capture frame callbacks to step time deterministically.
jest.mock("@react-three/fiber", () => ({
  Canvas: jest.fn(() => <canvas />),
  useFrame: jest.fn(),
  useThree: jest.fn(),
}));

it("keeps the background behind the content and the overlay clear of pointer events", async () => {
  sessionStorage.setItem("introAnimationPlayed", "true");
  const { container } = render(<SpaceBackground />);
  sessionStorage.clear();
  const background = container.querySelector("canvas").parentElement;
  expect(background).toHaveClass("fixed", "inset-0", "z-0");
  expect(background.querySelector(".pointer-events-none")).toBeInTheDocument();
  expect(await axe(container)).toHaveNoViolations();
});

describe("intro", () => {
  const finished = jest.fn();
  let motion;
  beforeEach(() => {
    jest.useFakeTimers();
    motion = { matches: false, addEventListener: jest.fn(), removeEventListener: jest.fn() };
    window.matchMedia.mockReturnValue(motion);
    window.addEventListener("introAnimationComplete", finished);
  });
  afterEach(() => {
    window.removeEventListener("introAnimationComplete", finished);
    sessionStorage.clear();
    jest.useRealTimers();
  });

  it("finishes once, then skips the intro on later mounts in the same tab", () => {
    const { unmount } = render(<SpaceBackground />);
    const scene = () => Canvas.mock.lastCall[0].children[1].props;
    expect(scene()).toMatchObject({ triggerExplosion: false, skipAnimation: false });
    act(() => jest.advanceTimersByTime(RING_CONVERGE_DURATION));
    expect(scene().triggerExplosion).toBe(true);
    act(() => jest.advanceTimersByTime(FLASH_TRIGGER_DELAY - RING_CONVERGE_DURATION));
    expect(finished).not.toHaveBeenCalled();
    act(() => jest.advanceTimersByTime(ANIMATION_COMPLETE_DELAY - FLASH_TRIGGER_DELAY));
    expect(finished).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem("introAnimationPlayed")).toBe("true");
    unmount();
    render(<SpaceBackground />);
    expect(scene().skipAnimation).toBe(true);
    act(() => jest.runOnlyPendingTimers());
    expect(finished).toHaveBeenCalledTimes(2);
  });

  it("honors motion preferences at mount and after changes", () => {
    motion.matches = true;
    const { container, unmount } = render(<SpaceBackground />);
    expect(container.querySelector("canvas")).toBeNull();
    expect(container.firstChild).toHaveClass("bg-black");
    const change = motion.addEventListener.mock.calls[0][1];
    act(() => change({ matches: false }));
    expect(container.querySelector("canvas")).toBeInTheDocument();
    act(() => change({ matches: true }));
    expect(container.querySelector("canvas")).toBeNull();
    unmount();
    expect(motion.removeEventListener).toHaveBeenCalledWith("change", change);
  });

  it("cancels timers if the user leaves before the flash", () => {
    render(<SpaceBackground />).unmount();
    act(() => jest.runOnlyPendingTimers());
    expect(finished).not.toHaveBeenCalled();
    expect(sessionStorage.getItem("introAnimationPlayed")).toBeNull();
  });
});

it("eases the camera toward the mouse while keeping the origin in view", () => {
  const camera = new PerspectiveCamera();
  const lookAt = jest.spyOn(camera, "lookAt").mockImplementation(() => {});
  useThree.mockReturnValue({ camera });
  const remove = jest.spyOn(window, "removeEventListener");
  const { unmount } = render(<CameraController />);
  fireEvent.mouseMove(window, { clientX: window.innerWidth, clientY: window.innerHeight });
  const [step] = useFrame.mock.lastCall;
  step();
  expect(camera.position.x).toBeCloseTo(0.32);
  expect(camera.position.y).toBeCloseTo(-0.2);
  expect(camera.rotation.x).toBeLessThan(0);
  expect(camera.rotation.y).toBeGreaterThan(0);
  expect(lookAt).toHaveBeenCalledWith(0, 0, 0);
  unmount();
  expect(remove).toHaveBeenCalledWith("mousemove", expect.any(Function));
});

describe("star geometry", () => {
  it("expands from the center, clamps at the final radius and keeps rotating", () => {
    jest.spyOn(Math, "random").mockReturnValue(0.5);
    const { result } = renderHook(() => CosmicStarfield({ count: 2, explode: true }));
    const { position } = result.current.props.geometry.attributes;
    const [step] = useFrame.mock.lastCall;
    const rotation = { y: 0 };
    result.current.ref.current = { rotation };
    const radius = () => Math.hypot(...position.array.slice(0, 3));
    expect(radius()).toBe(0);
    step({ clock: { elapsedTime: 0.4 } }, 0.4);
    const halfway = radius();
    step({ clock: { elapsedTime: 2 } }, 1.6);
    expect(radius()).toBeGreaterThan(20);
    expect(radius()).toBeLessThanOrEqual(120);
    expect(halfway / radius()).toBeCloseTo(0.875);
    expect(position.version).toBeGreaterThan(0);
    const end = position.array.slice();
    step({ clock: { elapsedTime: 3 } }, 1);
    expect(position.array).toEqual(end);
    expect(rotation.y).toBeCloseTo(0.009);
  });

  it.each([
    [0.2, 0.8, 1.8],
    [0.8, 1.8, 3],
    [0.95, 3, 5],
    [0.99, 5, 9],
  ])(
    "places stars immediately in the right size range when skipping (roll %s)",
    (roll, min, max) => {
      jest.spyOn(Math, "random").mockReturnValue(roll);
      const { result } = renderHook(() => CosmicStarfield({ count: 1, skipAnimation: true }));
      const { position, size, customColor } = result.current.props.geometry.attributes;
      expect(Math.hypot(...position.array)).toBeGreaterThanOrEqual(20);
      expect(position.version).toBeGreaterThan(0);
      expect(size.array[0]).toBeGreaterThanOrEqual(min);
      expect(size.array[0]).toBeLessThan(max);
      expect(customColor.array).toHaveLength(3);
    }
  );
});
