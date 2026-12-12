import {
  createContext,
  type CSSProperties,
  type PropsWithChildren,
  useState,
  useEffect,
} from "react";
import Link from "next/link";
import { useRouter } from "next/router";
import { palettes, defaultPalette, type Palette } from "./palettes";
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

export function Profiles() {
  return (
    <div className={styles.profiles}>
      <a href="https://github.com/joshrlowe">
        GitHub <Arrow />
      </a>
      <a href="https://www.linkedin.com/in/joshrlowe">
        LinkedIn <Arrow />
      </a>
    </div>
  );
}

const sections = ["About", "Projects", "Contact"];

function Navigation({ stage }: { stage: Stage }) {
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
        href={stage === "home" ? "#home" : "/design#home"}
        aria-label="Josh Lowe, home"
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
        {sections.map((name) => {
          const id = name.toLowerCase();
          if (stage === "home" && id === "contact")
            return (
              <a key={id} href={"#" + id} aria-current={active === id ? "location" : undefined}>
                {name}
              </a>
            );
          return (
            <Link
              key={id}
              href={id === "contact" ? "/design#contact" : "/design/" + id}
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

// Only the local comparison links expose these controls. Switching colors
// preserves the same camera, star positions and animation clock.
const choices = Object.keys(palettes) as Palette[];

function PalettePreview({
  palette,
  onChange,
  onClose,
}: {
  palette: Palette;
  onChange: (key: Palette) => void;
  onClose: () => void;
}) {
  useEffect(() => {
    function keydown(event: KeyboardEvent) {
      if (
        event.metaKey ||
        event.altKey ||
        event.ctrlKey ||
        event.repeat ||
        (event.target instanceof HTMLElement &&
          event.target.closest("input,textarea,select,dialog,[contenteditable]"))
      )
        return;
      const key = choices[Number(event.key) - 1];
      if (key) onChange(key);
    }
    window.addEventListener("keydown", keydown);
    return () => window.removeEventListener("keydown", keydown);
  }, [onChange]);
  return (
    <div className={styles.picker} role="group" aria-label="Preview a color palette">
      {choices.map((key, i) => {
        const { name, accent, cool } = palettes[key];
        return (
          <button
            key={key}
            type="button"
            title={name + " (" + (i + 1) + ")"}
            aria-label={name}
            aria-pressed={palette === key}
            onClick={() => onChange(key)}
          >
            <span style={{ background: "linear-gradient(145deg," + accent + "," + cool + ")" }} />
          </button>
        );
      })}
      <output>{palettes[palette].name}</output>
      <button
        type="button"
        title="Hide palette controls"
        aria-label="Hide palette controls"
        onClick={onClose}
      >
        <svg
          aria-hidden="true"
          width="14"
          height="14"
          viewBox="0 0 14 14"
          fill="none"
          stroke="currentColor"
        >
          <path d="M2 2l10 10M12 2L2 12" />
        </svg>
      </button>
    </div>
  );
}

// Retain the same canvas, orbital clock and pause state across portfolio routes.
export function PortfolioLayout({ children }: PropsWithChildren) {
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
    pathname === "/design"
      ? "home"
      : pathname === "/design/about"
        ? "about"
        : pathname === "/design/projects"
          ? "projects"
          : "detail";
  const [featured, setFeatured] = useState<string | null>(null);
  const [reading, setReading] = useState(false);
  const [palette, setPalette] = useState<Palette>(defaultPalette);
  const [comparing, setComparing] = useState(false);
  useEffect(() => {
    if (process.env.NODE_ENV !== "development") return;
    const choice = new URLSearchParams(location.search).get("palette");
    if (choice === null) return;
    setPalette(choices.find((key) => key === choice) ?? defaultPalette);
    setComparing(true);
  }, []);
  function selectPalette(key: Palette) {
    setPalette(key);
    const url = new URL(location.href);
    url.searchParams.set("palette", key);
    history.replaceState(history.state, "", url);
  }
  const colors = palettes[palette];
  return (
    <div
      className={styles.portfolio}
      data-stage={stage}
      data-palette={palette}
      style={{ "--accent": colors.accent, "--tint": colors.hot } as CSSProperties}
    >
      <Universe reading={reading} stage={stage} palette={palette} />
      <Navigation stage={stage} />
      {process.env.NODE_ENV === "development" && comparing && (
        <PalettePreview
          palette={palette}
          onChange={selectPalette}
          onClose={() => setComparing(false)}
        />
      )}
      <FeaturedProject.Provider value={{ slug: featured, select: setFeatured }}>
        <ContactOpen.Provider value={setReading}>{children}</ContactOpen.Provider>
      </FeaturedProject.Provider>
    </div>
  );
}
