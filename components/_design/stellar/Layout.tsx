import {
  createContext,
  type CSSProperties,
  type MouseEvent,
  useRef,
  type PropsWithChildren,
  useState,
  useEffect,
} from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { palettes, defaultPalette } from "./palettes";
import { siteDefaults, type SiteCopy } from "@/lib/siteCopy";
import { Universe } from "./Universe";
import type { Stage } from "./player";
import styles from "./Portfolio.module.css";

export function Arrow({ direction = "out" }: { direction?: "out" | "down" | "up" | "right" }) {
  const paths = {
    out: "M5 19 19 5M6 5h13v13",
    down: "M12 2v20m-7-7 7 7 7-7",
    up: "M12 22V2m-7 7 7-7 7 7",
    right: "M2 12h20m-7-7 7 7-7 7",
  };
  return (
    <svg
      aria-hidden="true"
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
    >
      <path d={paths[direction]} />
    </svg>
  );
}

// The WebGL player follows scroll position, so the return trip passes through
// the same scenes in reverse. A new gesture always gives control back.
function useReturnHome() {
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  return (event: MouseEvent<HTMLAnchorElement>) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button) return;
    event.preventDefault();
    active.current?.abort();
    const controller = new AbortController();
    active.current = controller;
    const cancel = () => controller.abort();
    const from = Math.max(0, window.scrollY);
    const duration = matchMedia("(prefers-reduced-motion: reduce)").matches
      ? 0
      : Math.min(1350, Math.sqrt(from) * 26);
    const start = performance.now();
    function frame(now: number) {
      if (controller.signal.aborted) return;
      const t = duration ? Math.max(0, Math.min(1, (now - start) / duration)) : 1;
      window.scrollTo({ top: from * (0.5 + 0.5 * Math.cos(t * Math.PI)), behavior: "instant" });
      if (t < 1) requestAnimationFrame(frame);
      else {
        cancel();
        history.replaceState(history.state, "", "#home");
        document.getElementById("intro")?.focus({ preventScroll: true });
      }
    }
    for (const type of ["wheel", "touchstart", "keydown", "pointerdown", "hashchange"]) {
      window.addEventListener(type, cancel, { signal: controller.signal, passive: true });
    }
    frame(start);
  };
}

export function BackToTop() {
  const returnHome = useReturnHome();
  return (
    <a href="#home" className={styles.scroll} onClick={returnHome}>
      Back to top <Arrow direction="up" />
    </a>
  );
}

function Navigation({ stage, site }: { stage: Stage; site: SiteCopy }) {
  const returnHome = useReturnHome();
  const HomeLink = stage === "home" ? "a" : Link;
  const [active, setActive] = useState("home");
  const [atTop, setAtTop] = useState(true);
  useEffect(() => {
    if (stage !== "home") return;
    const updateHeader = () => setAtTop(window.scrollY < 12);
    updateHeader();
    window.addEventListener("scroll", updateHeader, { passive: true });
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) setActive(entry.target.id);
      },
      { rootMargin: "-20% 0px -79% 0px" }
    );
    document.querySelectorAll("main > section").forEach((section) => observer.observe(section));
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", updateHeader);
    };
  }, [stage]);
  return (
    <header className={styles.header} data-top={stage === "home" && atTop}>
      <HomeLink
        className={styles.brand}
        href={stage === "home" ? "#home" : "/#home"}
        onClick={stage === "home" ? returnHome : undefined}
        aria-label={site.homeLabel}
      >
        <svg width="51" height="34" viewBox="0 0 54 36" fill="none" aria-hidden="true">
          <path
            d="M7 4H27L20 25C18.5 29.5 16 32 11 32H1L2.6 27H11C13.4 27 14.7 26 15.5 23.6L20.3 9H5.4Z"
            fill="currentColor"
          />
          <path d="M33 4H38L30.6 27H49L47.4 32H24Z" fill="currentColor" />
          <path d="M44 4H52L50.4 9H42.4Z" fill="var(--accent)" />
        </svg>
      </HomeLink>
      <nav aria-label="Main">
        {(
          [
            ["about", site.navAbout],
            ["projects", site.navProjects],
            ["contact", site.navContact],
          ] as const
        ).map(([id, name]) => {
          if (stage === "home" && id === "contact")
            return (
              <a key={id} href={"#" + id} aria-current={active === id ? "location" : undefined}>
                {name}
              </a>
            );
          return (
            <Link
              key={id}
              href={id === "contact" ? "/#contact" : "/" + id}
              aria-current={
                stage === "home" && active === id
                  ? "location"
                  : stage === id || (stage === "detail" && id === "projects")
                    ? "page"
                    : undefined
              }
            >
              {name}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}

export const FeaturedProject = createContext<{
  slug: string | null;
  select: (slug: string) => void;
}>({ slug: null, select: () => {} });

export const ContactOpen = createContext<(open: boolean) => void>(() => {});

// Retain the same canvas, orbital clock and pause state across portfolio routes.
export function PortfolioLayout({
  children,
  site = siteDefaults,
}: PropsWithChildren<{ site?: SiteCopy }>) {
  const { pathname, events } = useRouter();
  // Remember where visitors left each long page, including filtered results.
  useEffect(() => {
    let key = history.state?.key;
    const positions = new Map<string, number>();
    const previous = history.scrollRestoration;
    history.scrollRestoration = "manual";
    const save = () => {
      if (key) positions.set(key, window.scrollY);
    };
    const restore = () => {
      const next = history.state?.key;
      if (next === key) return;
      key = next;
      const y = positions.get(key);
      if (y !== undefined && !location.hash) window.scrollTo({ top: y, behavior: "instant" });
    };
    events.on("routeChangeStart", save);
    events.on("routeChangeComplete", restore);
    return () => {
      events.off("routeChangeStart", save);
      events.off("routeChangeComplete", restore);
      history.scrollRestoration = previous;
    };
  }, [events]);
  const stage: Stage =
    pathname === "/"
      ? "home"
      : pathname === "/about"
        ? "about"
        : pathname === "/projects"
          ? "projects"
          : "detail";
  const [featured, setFeatured] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const palette = defaultPalette;
  const colors = palettes[palette];
  return (
    <div
      className={styles.portfolio}
      data-stage={stage}
      data-palette={palette}
      style={{ "--accent": colors.accent, "--tint": colors.hot } as CSSProperties}
    >
      <Universe reading={reading} stage={stage} palette={palette} />
      <Navigation stage={stage} site={site} />
      <FeaturedProject.Provider value={{ slug: featured, select: setFeatured }}>
        <ContactOpen.Provider value={setReading}>{children}</ContactOpen.Provider>
      </FeaturedProject.Provider>
    </div>
  );
}
