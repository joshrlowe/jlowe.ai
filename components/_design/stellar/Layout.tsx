import { createContext, type PropsWithChildren, useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/router";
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
  const [active, setActive] = useState("home");
  useEffect(() => {
    if (stage !== "home") return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) if (entry.isIntersecting) setActive(entry.target.id);
      },
      { rootMargin: "-40% 0px -50% 0px" }
    );
    document.querySelectorAll("main > section").forEach((section) => observer.observe(section));
    return () => observer.disconnect();
  }, [stage]);
  return (
    <header className={styles.header}>
      <Link
        className={styles.brand}
        href={stage === "home" ? "#home" : "/design#home"}
        aria-label="Josh Lowe, home"
      >
        <svg width="38" height="38" viewBox="0 0 44 44" fill="none" aria-hidden="true">
          <ellipse
            cx="22"
            cy="22"
            rx="22"
            ry="8.2"
            transform="rotate(-38 22 22)"
            stroke="currentColor"
            strokeWidth="1.5"
          />
          <path
            d="M22 2C24 18 25 20 39 22C25 24 24 26 22 42C20 26 19 24 5 22C19 20 20 18 22 2Z"
            fill="currentColor"
          />
        </svg>
        <span>jlowe.ai</span>
      </Link>
      <nav aria-label="Main">
        {sections.map((name) => {
          const id = name.toLowerCase();
          if (stage === "home")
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
                stage === id || (stage === "detail" && id === "projects") ? "page" : undefined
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

export const ContactOpen = createContext<(open: boolean) => void>(() => {});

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
  const [reading, setReading] = useState(false);
  return (
    <div className={styles.portfolio} data-stage={stage}>
      <Navigation stage={stage} />
      <Universe reading={reading} stage={stage} />
      <ContactOpen.Provider value={setReading}>{children}</ContactOpen.Provider>
    </div>
  );
}
