/**
 * Tests for useReadDuration hook
 *
 * Tests read duration tracking with visibility API.
 */

import { renderHook, act } from "@testing-library/react";
import { useReadDuration } from "@/lib/hooks/useReadDuration";

describe("useReadDuration", () => {
  beforeEach(() => {
    jest.useFakeTimers();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it("should initialize with zero duration", () => {
    const { result } = renderHook(() => useReadDuration({ slug: "test-article" }));

    expect(result.current.durationSeconds).toBe(0);
    expect(result.current.isActive).toBe(true);
  });

  it("should track duration over time", () => {
    const { result } = renderHook(() => useReadDuration({ slug: "test-article" }));

    act(() => {
      jest.advanceTimersByTime(3000);
    });

    expect(result.current.durationSeconds).toBeGreaterThanOrEqual(2);
  });

  it("should format duration correctly", () => {
    const { result } = renderHook(() => useReadDuration({ slug: "test-article" }));

    // Initial state
    expect(result.current.formattedDuration).toBe("0s");

    // After some time
    act(() => {
      jest.advanceTimersByTime(65000); // 65 seconds
    });

    // Should be around "1m Xs"
    expect(result.current.formattedDuration).toMatch(/1m \d+s|1m/);
  });

  it("should call onUnmount with duration data", () => {
    const onUnmount = jest.fn();

    const { unmount } = renderHook(() =>
      useReadDuration({
        slug: "test-article",
        onUnmount,
      })
    );

    act(() => {
      jest.advanceTimersByTime(5000);
    });

    unmount();

    expect(onUnmount).toHaveBeenCalledWith(
      expect.objectContaining({
        slug: "test-article",
        durationSeconds: expect.any(Number),
      })
    );
  });

  it("should not call onUnmount with zero duration", () => {
    const onUnmount = jest.fn();

    // Render and immediately unmount
    const { unmount } = renderHook(() =>
      useReadDuration({
        slug: "test-article",
        onUnmount,
      })
    );

    unmount();

    expect(onUnmount).not.toHaveBeenCalled();
  });

  it("should pause and resume based on document visibility", () => {
    const hidden = jest.spyOn(document, "hidden", "get");
    const setHidden = (value) => {
      hidden.mockReturnValue(value);
      act(() => document.dispatchEvent(new Event("visibilitychange")));
    };
    const { result } = renderHook(() => useReadDuration({ slug: "test-article" }));
    act(() => jest.advanceTimersByTime(3000));
    expect(result.current.durationSeconds).toBe(3);
    setHidden(true);
    expect(result.current.isActive).toBe(false);
    act(() => jest.advanceTimersByTime(60000));
    expect(result.current.durationSeconds).toBe(3);
    setHidden(false);
    expect(result.current.isActive).toBe(true);
    act(() => jest.advanceTimersByTime(2000));
    expect(result.current.durationSeconds).toBe(5);
  });

  it("starts hidden, then reports once per article with the latest callback and no leftover timer", () => {
    const hidden = jest.spyOn(document, "hidden", "get").mockReturnValue(true);
    const initial = jest.fn();
    const updated = jest.fn();
    const next = jest.fn();
    const { result, rerender, unmount } = renderHook((props) => useReadDuration(props), {
      initialProps: { slug: "first", onUnmount: initial },
    });
    expect(result.current.isActive).toBe(false);
    act(() => jest.advanceTimersByTime(12000));
    hidden.mockReturnValue(false);
    act(() => document.dispatchEvent(new Event("visibilitychange")));
    act(() => jest.advanceTimersByTime(2500));
    rerender({ slug: "first", onUnmount: updated });
    expect(initial).not.toHaveBeenCalled();
    expect(updated).not.toHaveBeenCalled();
    act(() => jest.advanceTimersByTime(1500));
    rerender({ slug: "second", onUnmount: next });
    expect(updated).toHaveBeenCalledTimes(1);
    expect(updated).toHaveBeenCalledWith({ slug: "first", durationSeconds: 4 });
    expect(result.current.durationSeconds).toBe(0);
    act(() => jest.advanceTimersByTime(1000));
    unmount();
    expect(next).toHaveBeenCalledTimes(1);
    expect(next).toHaveBeenCalledWith({ slug: "second", durationSeconds: 1 });
    expect(jest.getTimerCount()).toBe(0);
  });

  it("should not track without slug", () => {
    const onUnmount = jest.fn();

    const { unmount } = renderHook(() => useReadDuration({ onUnmount }));

    act(() => {
      jest.advanceTimersByTime(5000);
    });

    unmount();

    expect(onUnmount).not.toHaveBeenCalled();
  });
});
