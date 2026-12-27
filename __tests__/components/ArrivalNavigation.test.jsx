import { fireEvent, render, screen } from "@testing-library/react";
import { useRouter } from "next/router";
import { BackToTop, PortfolioLayout } from "@/components/_design/stellar/Layout";
import { SelectedProjects } from "@/components/_design/stellar/SelectedProjects";

jest.mock("@/components/_design/stellar/Universe", () => ({ Universe: () => null }));

let events;
beforeEach(() => {
  events = { on: jest.fn(), off: jest.fn() };
  useRouter.mockReturnValue({ pathname: "/", events });
});
afterEach(() => {
  history.replaceState(null, "", "/");
  window.scrollY = 0;
});

test("home navigation tracks visible sections and returns focus to the intro without motion", () => {
  history.replaceState(null, "", "#contact");
  render(
    <PortfolioLayout>
      <main>
        <section id="intro" tabIndex={-1} />
        <section id="contact">
          <BackToTop />
        </section>
      </main>
    </PortfolioLayout>
  );
  const link = screen.getByRole("link", { name: "Contact" });
  expect(link).toHaveAttribute("href", "#contact");
  expect(link).toHaveAttribute("aria-current", "location");
  const header = screen.getByRole("banner");
  expect(header).toHaveAttribute("data-top", "true");
  window.scrollY = 600;
  fireEvent.scroll(window);
  expect(header).toHaveAttribute("data-top", "false");
  matchMedia.mockReturnValueOnce({ matches: true });
  fireEvent.click(screen.getByRole("link", { name: "Back to top" }));
  expect(scrollTo).toHaveBeenLastCalledWith({ top: 0, behavior: "instant" });
  expect(location.hash).toBe("#home");
  expect(document.getElementById("intro")).toHaveFocus();
});

test("a new gesture cancels the animated return without changing the current hash", () => {
  history.replaceState(null, "", "#projects");
  window.scrollY = 400;
  jest.spyOn(performance, "now").mockReturnValue(0);
  let frame;
  requestAnimationFrame.mockImplementation((callback) => {
    frame = callback;
  });
  render(<BackToTop />);
  const link = screen.getByRole("link");
  fireEvent.click(link);
  frame(260);
  expect(scrollTo.mock.calls.at(-1)[0].top).toBeCloseTo(200);
  fireEvent.wheel(window);
  frame(520);
  expect(scrollTo).toHaveBeenCalledTimes(2);
  expect(location.hash).toBe("#projects");
  fireEvent.click(link);
  frame(520);
  expect(location.hash).toBe("#home");
});

test.each([
  ["/about", "About"],
  ["/projects", "Projects"],
  ["/projects/[slug]", "Projects"],
])("%s keeps the right navigation active and supplies plain home links", (pathname, current) => {
  useRouter.mockReturnValue({ pathname, events });
  render(<PortfolioLayout />);
  expect(screen.getByRole("link", { name: current })).toHaveAttribute("aria-current", "page");
  expect(screen.getByRole("link", { name: "Contact" })).toHaveAttribute("href", "/#contact");
  expect(screen.getByRole("link", { name: /home/i })).toHaveAttribute("href", "/#home");
});

test("history restores each page's position but defers to explicit hash navigation", () => {
  history.replaceState({ key: "archive" }, "", "/projects");
  const previous = history.scrollRestoration;
  const { unmount } = render(<PortfolioLayout />);
  expect(history.scrollRestoration).toBe("manual");
  const listener = (event) => events.on.mock.calls.find(([name]) => name === event)[1];
  const start = listener("routeChangeStart");
  const end = listener("routeChangeComplete");
  function navigate(y, key, path) {
    window.scrollY = y;
    start();
    history.replaceState({ key }, "", path);
    end();
  }
  navigate(840, "detail", "/projects/alpha");
  expect(scrollTo).not.toHaveBeenCalled();
  navigate(160, "archive", "/projects");
  expect(scrollTo).toHaveBeenLastCalledWith({ top: 840, behavior: "instant" });
  navigate(840, "detail", "/projects/alpha#paper");
  end();
  expect(scrollTo).toHaveBeenCalledTimes(1);
  unmount();
  expect(events.off).toHaveBeenCalledWith("routeChangeStart", start);
  expect(events.off).toHaveBeenCalledWith("routeChangeComplete", end);
  expect(history.scrollRestoration).toBe(previous);
});

const projects = ["Alpha", "Beta", "Gamma"].map((title) => ({ title, slug: title.toLowerCase() }));
const carousel = (items) => (
  <PortfolioLayout>
    <SelectedProjects projects={items} />
  </PortfolioLayout>
);
const active = () => screen.getByRole("link", { name: /View project/ });

test("arrow keys wrap between slides, maintain focus and ignore browser shortcuts", () => {
  requestAnimationFrame.mockImplementation((callback) => {
    callback();
  });
  render(carousel(projects));
  active().focus();
  fireEvent.keyDown(active(), { key: "ArrowLeft" });
  expect(active()).toHaveAttribute("href", "/projects/gamma");
  expect(active()).toHaveFocus();
  fireEvent.keyDown(active(), { key: "ArrowRight", ctrlKey: true });
  fireEvent.keyDown(active(), { key: "Tab" });
  expect(active()).toHaveAttribute("href", "/projects/gamma");
  fireEvent.keyDown(active(), { key: "ArrowRight" });
  expect(active()).toHaveAttribute("href", "/projects/alpha");
  expect(active()).toHaveFocus();
  for (const [button, expected] of [
    ["Show Beta", "Beta"],
    ["Next project", "Gamma"],
    ["Previous project", "Beta"],
  ]) {
    fireEvent.click(screen.getByRole("button", { name: button }));
    expect(screen.getByRole("button", { name: "Show " + expected })).toHaveAttribute(
      "aria-pressed",
      "true"
    );
  }
});

test("only deliberate single-finger horizontal swipes change the visible slide", () => {
  render(carousel(projects));
  function swipe(x, y, cancel = false, count = 1) {
    const target = active();
    fireEvent.touchStart(target, { touches: Array(count).fill({ clientX: 100, clientY: 100 }) });
    if (cancel) fireEvent.touchCancel(target);
    fireEvent.touchEnd(target, { changedTouches: [{ clientX: x, clientY: y }] });
  }
  swipe(10, 0);
  swipe(80, 100);
  swipe(10, 100, true);
  swipe(10, 100, false, 2);
  expect(active()).toHaveAttribute("href", "/projects/alpha");
  swipe(10, 100);
  expect(active()).toHaveAttribute("href", "/projects/beta");
  swipe(180, 100);
  expect(active()).toHaveAttribute("href", "/projects/alpha");
});

test("the archive stays reachable even without a carousel selection", () => {
  const { rerender } = render(carousel([]));
  expect(screen.getByRole("link", { name: "Explore all projects" })).toHaveAttribute(
    "href",
    "/projects"
  );
  expect(screen.queryByRole("button")).toBeNull();
  rerender(carousel(projects.slice(0, 1)));
  fireEvent.keyDown(active(), { key: "ArrowLeft" });
  expect(active()).toHaveAttribute("href", "/projects/alpha");
  expect(screen.queryByRole("button")).toBeNull();
});
