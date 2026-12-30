import { act, render, renderHook } from "@testing-library/react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import FluidHeatShader from "@/components/_design/FluidHeatShader";

jest.mock("three", () => jest.requireActual("../../node_modules/three/build/three.module.js"));
jest.mock("@react-three/fiber", () => ({
  Canvas: jest.fn(() => <canvas />),
  useFrame: jest.fn(),
  useThree: jest.fn(),
}));

it("renders on demand without a motion subscription when static is forced", () => {
  const { container } = render(<FluidHeatShader forceStatic />);
  expect(container.firstChild).toHaveAttribute("aria-hidden", "true");
  expect(Canvas.mock.lastCall[0].frameloop).toBe("demand");
  expect(window.matchMedia).not.toHaveBeenCalled();
});

it("adjusts shader inputs for pointer movement, resizing and reduced motion", () => {
  const motion = { matches: false, addEventListener: jest.fn(), removeEventListener: jest.fn() };
  window.matchMedia.mockReturnValue(motion);
  const gl = {
    domElement: { getBoundingClientRect: () => ({ left: 10, top: 10, width: 800, height: 600 }) },
  };
  useThree.mockReturnValue({ size: { width: 800, height: 600 }, gl });
  const view = render(<FluidHeatShader intensity={0.5} />);
  expect(Canvas.mock.lastCall[0].frameloop).toBe("always");

  // Run the plane with a material ref just as the canvas renderer would, without a GPU.
  const plane = () => Canvas.mock.lastCall[0].children;
  const { result, rerender, unmount } = renderHook(() => plane().type(plane().props));
  const shader = result.current.props.children.find((child) => child.type === "shaderMaterial");
  const { uniforms } = shader.props;
  shader.ref.current = { uniforms };
  expect(uniforms.uIntensity.value).toBe(0.5);
  window.dispatchEvent(new MouseEvent("pointermove", { clientX: 810, clientY: 610 }));
  useFrame.mock.lastCall[0]({}, 0.25);
  expect(uniforms.uMouse.value.x).toBeCloseTo(0.56);
  expect(uniforms.uMouse.value.y).toBeCloseTo(0.44);
  expect(uniforms.uTime.value).toBe(0.25);

  const change = motion.addEventListener.mock.calls[0][1];
  act(() => change({ matches: true }));
  expect(Canvas.mock.lastCall[0].frameloop).toBe("demand");
  useThree.mockReturnValue({ size: { width: 375, height: 900 }, gl });
  view.rerender(<FluidHeatShader intensity={0.2} />);
  rerender();
  useFrame.mock.lastCall[0]({}, 0.5);
  expect(uniforms.uResolution.value.toArray()).toEqual([375, 900]);
  expect(uniforms.uStatic.value).toBe(1);
  expect(uniforms.uIntensity.value).toBe(0.2);
  expect(uniforms.uTime.value).toBe(0.25);
  const remove = jest.spyOn(window, "removeEventListener");
  unmount();
  view.unmount();
  expect(remove).toHaveBeenCalledWith("pointermove", expect.any(Function));
  expect(motion.removeEventListener).toHaveBeenCalledWith("change", change);
});
