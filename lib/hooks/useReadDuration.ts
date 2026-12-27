import { useState, useEffect, useRef } from "react";

interface UseReadDurationOptions {
  slug?: string;
  onUnmount?: (data: { slug: string; durationSeconds: number }) => void;
}

interface UseReadDurationResult {
  durationSeconds: number;
  isActive: boolean;
  formattedDuration: string;
}

export function useReadDuration({
  slug,
  onUnmount,
}: UseReadDurationOptions = {}): UseReadDurationResult {
  const [durationSeconds, setDurationSeconds] = useState(0);
  const [isActive, setIsActive] = useState(Boolean(slug));
  const report = useRef(onUnmount);

  // The analytics callback captures current scroll depth. Keep it fresh without
  // ending the reading session on each render.
  useEffect(() => {
    report.current = onUnmount;
  }, [onUnmount]);

  useEffect(() => {
    setDurationSeconds(0);
    if (!slug) {
      setIsActive(false);
      return;
    }

    let elapsedMs = 0;
    let visibleSince: number | null = null;
    let interval: ReturnType<typeof setInterval> | undefined;

    const seconds = () =>
      Math.floor((elapsedMs + (visibleSince === null ? 0 : Date.now() - visibleSince)) / 1000);

    function updateVisibility() {
      setIsActive(!document.hidden);
      if (document.hidden && visibleSince !== null) {
        elapsedMs += Date.now() - visibleSince;
        visibleSince = null;
        clearInterval(interval);
        setDurationSeconds(seconds());
      } else if (!document.hidden && visibleSince === null) {
        visibleSince = Date.now();
        interval = setInterval(() => setDurationSeconds(seconds()), 1000);
      }
    }

    updateVisibility();
    document.addEventListener("visibilitychange", updateVisibility);
    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", updateVisibility);
      const durationSeconds = seconds();
      if (durationSeconds > 0) report.current?.({ slug, durationSeconds });
    };
  }, [slug]);

  return {
    durationSeconds,
    isActive,
    formattedDuration: formatDuration(durationSeconds),
  };
}

function formatDuration(seconds: number): string {
  if (seconds < 60) {
    return `${seconds}s`;
  }
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;
  return remainingSeconds > 0 ? `${minutes}m ${remainingSeconds}s` : `${minutes}m`;
}

export default useReadDuration;
