import Link from "next/link";
import { useRouter } from "next/router";
import type { PropsWithChildren } from "react";

type ProjectsLinkProps = PropsWithChildren<{
  href: "/design/projects" | "/design#projects";
  className: string;
}>;

// Preserve normal link behavior (including opening a new tab) and frame
// the destination before the browser takes its second snapshot.
export function ProjectsLink({ href, className, children }: ProjectsLinkProps) {
  const router = useRouter();
  return (
    <Link
      href={href}
      className={className}
      onNavigate={(event) => {
        if (!document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches)
          return;
        event.preventDefault();
        const root = document.documentElement;
        if (root.hasAttribute("data-project-transition")) return;
        root.setAttribute("data-project-transition", "");
        // Stop any in-flight anchor scroll before the browser suspends painting.
        window.scrollTo({ top: window.scrollY, behavior: "instant" });
        const transition = document.startViewTransition(async () => {
          if (!(await router.push(href, undefined, { scroll: false }))) return;
          const section = document.getElementById("projects");
          window.scrollTo({ top: section?.offsetTop ?? 0, behavior: "instant" });
        });
        const cleanup = () => root.removeAttribute("data-project-transition");
        void transition.finished.then(cleanup, cleanup);
      }}
    >
      {children}
    </Link>
  );
}
