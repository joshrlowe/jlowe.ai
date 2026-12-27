import { fireEvent, render, screen } from "@testing-library/react";
import { useRouter } from "next/router";
import { ProjectsLink } from "@/components/_design/stellar/ProjectsLink";

// The shared Link mock renders a plain anchor and drops Next's onNavigate callback.
jest.mock(
  "next/link",
  () =>
    function Link({ onNavigate, href, children }) {
      return (
        <a href={href} onClick={onNavigate}>
          {children}
        </a>
      );
    }
);

const push = jest.fn();
let finished;
beforeEach(() => {
  useRouter.mockReturnValue({ push });
  document.startViewTransition = jest.fn((update) => {
    finished = update();
    return { finished };
  });
  render(
    <>
      <ProjectsLink href="/#projects">Return to projects</ProjectsLink>
      <section id="projects" />
    </>
  );
  Object.defineProperty(document.getElementById("projects"), "offsetTop", { value: 750 });
});
afterEach(() => {
  delete document.startViewTransition;
  document.documentElement.removeAttribute("data-project-transition");
});

test("frames the selected section after routing and ignores duplicate transitions", async () => {
  push.mockResolvedValue(true);
  const anchor = screen.getByRole("link");
  fireEvent.click(anchor);
  fireEvent.click(anchor);
  expect(document.documentElement).toHaveAttribute("data-project-transition");
  expect(push).toHaveBeenCalledTimes(1);
  expect(push).toHaveBeenCalledWith("/#projects", undefined, { scroll: false });
  await finished;
  expect(scrollTo).toHaveBeenLastCalledWith({ top: 750, behavior: "instant" });
  expect(document.documentElement).not.toHaveAttribute("data-project-transition");
});

test.each(["cancelled", "failed"])(
  "a %s navigation releases the transition without scrolling to a new section",
  async (mode) => {
    if (mode === "cancelled") push.mockResolvedValue(false);
    else push.mockRejectedValue(new Error("route unavailable"));
    fireEvent.click(screen.getByRole("link"));
    await finished.catch(() => {});
    expect(scrollTo).toHaveBeenCalledTimes(1);
    expect(document.documentElement).not.toHaveAttribute("data-project-transition");
  }
);

test("reduced motion leaves navigation to the normal link", () => {
  matchMedia.mockReturnValueOnce({ matches: true });
  const link = screen.getByRole("link");
  expect(link).toHaveAttribute("href", "/#projects");
  expect(fireEvent.click(link)).toBe(true);
  expect(document.startViewTransition).not.toHaveBeenCalled();
  expect(push).not.toHaveBeenCalled();
});
