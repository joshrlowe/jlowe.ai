import { act, render, screen } from "@testing-library/react";
import { GitHubCalendar } from "react-github-calendar";
import LazyCalendar from "@/components/GitHub/LazyCalendar";

jest.mock("react-github-calendar", () => {
  const calendar = jest.fn(() => <div>Calendar ready</div>);
  return {
    __esModule: true,
    get GitHubCalendar() {
      return calendar;
    },
  };
});

const originalFetch = global.fetch;
const days = Array.from({ length: 210 }, (_, i) => ({
  // Local noon keeps the last Saturday stable across time zones.
  date: new Date(2026, 0, 4 + i, 12).toISOString(),
  count: 1,
}));
beforeEach(() => {
  jest.useFakeTimers();
  global.fetch = jest.fn().mockRejectedValue(new Error("offline"));
});
afterEach(() => {
  jest.useRealTimers();
  global.fetch = originalFetch;
});

it.each(["invalid", "unavailable"])(
  "keeps a working profile link if the calendar bundle is %s",
  async (failure) => {
    const calendar = jest.spyOn(require("react-github-calendar"), "GitHubCalendar", "get");
    if (failure === "invalid") calendar.mockReturnValue(null);
    else
      calendar.mockImplementation(() => {
        throw new Error("bundle unavailable");
      });
    render(<LazyCalendar username="dev" isMobile={false} onDataLoaded={jest.fn()} />);
    const link = await screen.findByRole("link", { name: "View on GitHub" });
    expect(link).toHaveAttribute("href", "https://github.com/dev");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
    calendar.mockRestore();
  }
);

it("shows a delayed loading message until the bundle resolves", async () => {
  render(<LazyCalendar username="dev" isMobile={false} onDataLoaded={jest.fn()} />);
  act(() => jest.advanceTimersByTime(15000));
  expect(screen.getByText(/Taking longer/)).toBeInTheDocument();
  await screen.findByText("Calendar ready");
  expect(screen.queryByText(/Taking longer/)).toBeNull();
});

async function mount(isMobile = false) {
  const onDataLoaded = jest.fn();
  const view = render(
    <LazyCalendar username="dev" isMobile={isMobile} onDataLoaded={onDataLoaded} />
  );
  expect(screen.getByText("Loading contributions...")).toBeInTheDocument();
  await screen.findByText("Calendar ready");
  return { ...view, onDataLoaded, transformData: GitHubCalendar.mock.lastCall[0].transformData };
}

it("shows 14 complete weeks on mobile but computes stats over all days", async () => {
  const { transformData, onDataLoaded } = await mount(true);
  expect(screen.getByText("Less")).toBeInTheDocument();
  expect(screen.getByText("More")).toBeInTheDocument();
  const reverse = [...days].reverse();
  expect(transformData(reverse)).toEqual(days.slice(-98));
  expect(reverse[0]).toEqual(days.at(-1));
  act(() => jest.advanceTimersByTime(100));
  expect(onDataLoaded).toHaveBeenCalledWith({ total: 210, bestDay: 1, currentStreak: 210 });
});

it("keeps the longest dataset when the calendar renders several partial results", async () => {
  const { transformData, onDataLoaded } = await mount();
  expect(transformData([])).toEqual([]);
  expect(transformData(days)).toBe(days);
  transformData(days.slice(0, 3));
  act(() => jest.advanceTimersByTime(499));
  expect(onDataLoaded).not.toHaveBeenCalled();
  act(() => jest.advanceTimersByTime(1));
  expect(onDataLoaded).toHaveBeenCalledWith(expect.objectContaining({ total: 210 }));
});

it("publishes fallback stats only once when the API resolves before the bundle", async () => {
  fetch.mockResolvedValue({
    ok: true,
    json: async () => ({ contributions: [days[0], { ...days[1], count: 0 }] }),
  });
  const { transformData, onDataLoaded } = await mount();
  expect(fetch).toHaveBeenCalledWith(expect.stringContaining("/dev?y=last"));
  transformData(days);
  act(() => jest.advanceTimersByTime(500));
  expect(onDataLoaded).toHaveBeenCalledTimes(1);
  expect(onDataLoaded).toHaveBeenCalledWith({ total: 1, bestDay: 1, currentStreak: 0 });
});

it("falls back to the calendar when the API fails and cancels pending work on unmount", async () => {
  const error = jest.spyOn(console, "error").mockImplementation(() => {});
  fetch.mockResolvedValue({ ok: false, status: 503, statusText: "Unavailable" });
  const { transformData, onDataLoaded, unmount } = await mount();
  expect(error).toHaveBeenCalledWith(expect.any(String), 503, "Unavailable");
  transformData(days);
  unmount();
  act(() => jest.runOnlyPendingTimers());
  expect(onDataLoaded).not.toHaveBeenCalled();
});
