import { act, fireEvent, render, screen } from "@testing-library/react";
import { useRouter } from "next/router";
import { gsap, ScrollTrigger } from "@/lib/animations/gsap";
import { trackCtaClick } from "@/lib/analytics";
import FeaturedProjects from "@/components/FeaturedProjects";
import RecentActivity from "@/components/RecentActivity";
import RecentResources from "@/components/RecentResources";
import GitHubActivity from "@/components/GitHubActivity";
import HeroSection from "@/components/HeroSection";
import { ProjectCard, ProjectDetail } from "@/components/Project/index";

jest.unmock("@/lib/hooks");
jest.mock("@/lib/animations/gsap", () => ({
  gsap: { set: jest.fn(), fromTo: jest.fn(), to: jest.fn(), timeline: jest.fn() },
  ScrollTrigger: { create: jest.fn(), getAll: jest.fn() },
  registerGsapPlugins: jest.fn(),
}));
jest.mock("@/lib/analytics", () => ({ trackCtaClick: jest.fn(), trackProjectView: jest.fn() }));
jest.mock(
  "next/dynamic",
  () => () =>
    function Typing({ onComplete }) {
      return <button onClick={onComplete}>Complete typing</button>;
    }
);

const project = {
  id: "one",
  title: "Demo project",
  slug: "demo",
  tags: ["TypeScript"],
  status: "Completed",
  startDate: "2025-01-01",
  shortDescription: "A sample project",
};
const originalFetch = global.fetch;
afterEach(() => {
  global.fetch = originalFetch;
  sessionStorage.clear();
  jest.useRealTimers();
});

it.each([true, false])(
  "animates project and activity cards once they enter view (initially visible %s)",
  (visible) => {
    jest
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockReturnValue(visible ? { top: 0, bottom: 70 } : { top: 2000, bottom: 2070 });
    const triggers = [];
    ScrollTrigger.create.mockImplementation(({ onEnter }) => {
      const trigger = { onEnter, kill: jest.fn() };
      triggers.push(trigger);
      return trigger;
    });
    const { unmount } = render(
      <>
        <FeaturedProjects projects={[project]} />
        <RecentActivity projects={[project]} />
        <ProjectCard project={project} />
      </>
    );
    if (visible) {
      expect(triggers).toHaveLength(0);
    } else {
      expect(gsap.fromTo).not.toHaveBeenCalled();
      expect(gsap.to).not.toHaveBeenCalled();
      expect(triggers).toHaveLength(5);
      for (const trigger of triggers) trigger.onEnter();
    }
    expect(gsap.fromTo).toHaveBeenCalledTimes(4);
    expect(gsap.to).toHaveBeenCalledWith(
      expect.any(HTMLElement),
      expect.objectContaining({ opacity: 1 })
    );
    unmount();
    for (const trigger of triggers) expect(trigger.kill).toHaveBeenCalledTimes(1);
  }
);

it("renders the gallery, paper and collaborators while revealing the project details", () => {
  render(
    <ProjectDetail
      project={{
        ...project,
        images: [{ url: "/cover.png" }, { src: "/second.png" }],
        papers: [{ title: "Paper", url: "https://example.test/paper" }],
        teamMembers: [{ name: "Teammate" }],
      }}
    />
  );
  expect(gsap.fromTo).toHaveBeenCalledTimes(2);
  expect(screen.getByAltText("Demo project screenshot 2")).toHaveAttribute("src", "/second.png");
  expect(screen.getByRole("link", { name: /Paper/ })).toHaveAttribute(
    "href",
    "https://example.test/paper"
  );
  expect(screen.getByText("Teammate")).toBeVisible();
});

it("opens resource cards with Enter or click and clears their hover state", () => {
  const router = useRouter();
  useRouter.mockReturnValue(router);
  const trigger = { kill: jest.fn() };
  ScrollTrigger.getAll.mockReturnValue([trigger]);
  const articles = ["Tutorial", "Guide"].map((title, id) => ({
    id,
    title,
    slug: title.toLowerCase(),
    topic: "dev",
    postType: title,
    datePublished: "2025-04-03",
    tags: [],
  }));
  const { unmount } = render(<RecentResources resources={articles} />);
  const card = screen.getByRole("article", { name: /Guide/ });
  fireEvent.mouseEnter(card);
  expect(card.style.boxShadow).toContain("35px");
  fireEvent.mouseLeave(card);
  expect(card.style.boxShadow).toBe("none");
  fireEvent.keyDown(card, { key: "Tab" });
  expect(router.push).not.toHaveBeenCalled();
  fireEvent.keyDown(card, { key: "Enter" });
  fireEvent.click(card);
  expect(router.push.mock.calls).toEqual([["/articles/dev/guide"], ["/articles/dev/guide"]]);
  unmount();
  expect(trigger.kill).toHaveBeenCalled();
});

it("reveals fetched repositories and restores link styling on pointer exit", async () => {
  const trigger = { kill: jest.fn() };
  ScrollTrigger.getAll.mockReturnValue([trigger]);
  global.fetch = jest
    .fn()
    .mockResolvedValue({
      ok: true,
      json: async () => [
        {
          id: 1,
          name: "example-repo",
          html_url: "https://github.com/example/repo",
          updated_at: "2026-01-01",
        },
      ],
    });
  const { unmount } = render(<GitHubActivity githubUrl="https://github.com/example" />);
  const link = await screen.findByRole("link", { name: /example-repo/ });
  expect(gsap.fromTo).toHaveBeenCalledTimes(2);
  fireEvent.mouseEnter(link);
  expect(link.style.boxShadow).toContain("35px");
  fireEvent.mouseLeave(link);
  expect(link.style.boxShadow).toBe("none");
  unmount();
  expect(trigger.kill).toHaveBeenCalled();
});

it.each([true, false])(
  "reveals the hero after the intro and respects reduced motion (%s)",
  (reduced) => {
    jest.useFakeTimers();
    window.matchMedia.mockReturnValue({ matches: reduced });
    const timeline = { fromTo: jest.fn().mockReturnThis(), kill: jest.fn() };
    gsap.timeline.mockReturnValue(timeline);
    const { unmount, container } = render(
      <HeroSection
        homeContent={{
          primaryCta: { text: "Work", href: "/projects" },
          secondaryCta: { text: "Message", href: "/contact" },
        }}
      />
    );
    expect(screen.queryByText("Complete typing")).toBeNull();
    act(() => jest.advanceTimersByTime(3300));
    fireEvent.click(screen.getByText("Complete typing"));
    if (reduced) {
      expect(gsap.timeline).not.toHaveBeenCalled();
      expect(gsap.set).toHaveBeenCalledWith(expect.any(HTMLElement), { opacity: 1, y: 0 });
    } else {
      expect(timeline.fromTo).toHaveBeenCalledTimes(4);
    }
    for (const [kind, href] of [
      ["primary", "/projects"],
      ["secondary", "/contact"],
    ]) {
      const link = container.querySelector(`a[href="${href}"]`);
      link.addEventListener("click", (event) => event.preventDefault());
      fireEvent.click(link);
      expect(trackCtaClick).toHaveBeenCalledWith(kind, href);
    }
    unmount();
    if (!reduced) expect(timeline.kill).toHaveBeenCalled();
  }
);
