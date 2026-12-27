/**
 * Tests for lib/analytics.js
 *
 * Verifies:
 * - Event tracking function
 * - Parameter validation
 * - SSR safety
 * - All 12 event types
 */

import { track } from "@vercel/analytics";
import {
  trackEvent,
  trackCtaClick,
  trackSocialShare,
  trackLinkCopy,
  trackArticleLike,
  trackCommentSubmit,
  trackProjectView,
  trackFilterChange,
  trackScrollDepth,
  trackExternalLink,
  trackSearchQuery,
  trackArticleView,
  trackReadDuration,
  ANALYTICS_EVENTS,
} from "@/lib/analytics";

// Mock @vercel/analytics
jest.mock("@vercel/analytics");

describe("Analytics Utility", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // jsdom provides window; jsdom 26 makes the global non-configurable, so
    // the SSR (no-window) case lives in analytics.ssr.test.js under the node
    // environment instead of redefining `global.window` here.
  });

  it("reports reading duration with the expected analytics property names", () => {
    trackReadDuration({ slug: "post", durationSeconds: 45, completed: false });
    expect(track).toHaveBeenCalledWith("read_duration", {
      slug: "post",
      duration_seconds: 45,
      completed: false,
    });
  });

  it("logs diagnostic information in development without interrupting the page", () => {
    jest.replaceProperty(process, "env", { ...process.env, NODE_ENV: "development" });
    const warn = jest.spyOn(console, "warn").mockImplementation(() => {});
    const log = jest.spyOn(console, "log").mockImplementation(() => {});
    const error = jest.spyOn(console, "error").mockImplementation(() => {});
    trackEvent("unknown");
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("unknown"));
    expect(track).not.toHaveBeenCalled();
    const failure = new Error("offline");
    track.mockImplementationOnce(() => {
      throw failure;
    });
    trackEvent(ANALYTICS_EVENTS.ARTICLE_VIEW);
    expect(log).toHaveBeenCalledWith(expect.stringContaining("article_view"), {});
    expect(error).toHaveBeenCalledWith(expect.any(String), failure);
  });

  describe("ANALYTICS_EVENTS", () => {
    it("should define all 12 event types", () => {
      expect(Object.keys(ANALYTICS_EVENTS)).toHaveLength(12);
      expect(ANALYTICS_EVENTS.CTA_CLICK).toBe("cta_click");
      expect(ANALYTICS_EVENTS.SOCIAL_SHARE).toBe("social_share");
      expect(ANALYTICS_EVENTS.LINK_COPY).toBe("link_copy");
      expect(ANALYTICS_EVENTS.ARTICLE_LIKE).toBe("article_like");
      expect(ANALYTICS_EVENTS.COMMENT_SUBMIT).toBe("comment_submit");
      expect(ANALYTICS_EVENTS.PROJECT_VIEW).toBe("project_view");
      expect(ANALYTICS_EVENTS.FILTER_CHANGE).toBe("filter_change");
      expect(ANALYTICS_EVENTS.SCROLL_DEPTH).toBe("scroll_depth");
      expect(ANALYTICS_EVENTS.EXTERNAL_LINK).toBe("external_link");
      expect(ANALYTICS_EVENTS.SEARCH_QUERY).toBe("search_query");
      expect(ANALYTICS_EVENTS.ARTICLE_VIEW).toBe("article_view");
      expect(ANALYTICS_EVENTS.READ_DURATION).toBe("read_duration");
    });
  });

  describe("trackEvent", () => {
    it("should call track with correct event name and properties", () => {
      trackEvent(ANALYTICS_EVENTS.CTA_CLICK, { cta_type: "primary" });

      expect(track).toHaveBeenCalledWith("cta_click", { cta_type: "primary" });
    });

    it("should call track with empty properties when none provided", () => {
      trackEvent(ANALYTICS_EVENTS.SOCIAL_SHARE);

      expect(track).toHaveBeenCalledWith("social_share", {});
    });

    it("should not call track for invalid event names", () => {
      trackEvent("invalid_event", {});

      expect(track).not.toHaveBeenCalled();
    });

    it("should handle track errors gracefully", () => {
      track.mockImplementationOnce(() => {
        throw new Error("Track error");
      });

      // Should not throw
      expect(() => trackEvent(ANALYTICS_EVENTS.CTA_CLICK, {})).not.toThrow();
    });
  });

  describe("trackCtaClick", () => {
    it("should track CTA click with type and destination", () => {
      trackCtaClick("primary", "/projects");

      expect(track).toHaveBeenCalledWith("cta_click", {
        cta_type: "primary",
        destination: "/projects",
      });
    });
  });

  describe("trackSocialShare", () => {
    it("should track social share with platform and URL", () => {
      trackSocialShare("twitter", "https://example.com/article");

      expect(track).toHaveBeenCalledWith("social_share", {
        platform: "twitter",
        url: "https://example.com/article",
      });
    });
  });

  describe("trackLinkCopy", () => {
    it("should track link copy with URL", () => {
      trackLinkCopy("https://example.com/article");

      expect(track).toHaveBeenCalledWith("link_copy", {
        url: "https://example.com/article",
      });
    });
  });

  describe("trackArticleLike", () => {
    it("should track article like with ID and title", () => {
      trackArticleLike("article-123", "My Article Title");

      expect(track).toHaveBeenCalledWith("article_like", {
        article_id: "article-123",
        article_title: "My Article Title",
      });
    });
  });

  describe("trackCommentSubmit", () => {
    it("should track comment submit with post ID", () => {
      trackCommentSubmit("post-456");

      expect(track).toHaveBeenCalledWith("comment_submit", {
        post_id: "post-456",
      });
    });
  });

  describe("trackProjectView", () => {
    it("should track project view with ID and title", () => {
      trackProjectView("project-789", "My Project");

      expect(track).toHaveBeenCalledWith("project_view", {
        project_id: "project-789",
        project_title: "My Project",
      });
    });
  });

  describe("trackFilterChange", () => {
    it("should track filter change with type and value", () => {
      trackFilterChange("status", "completed");

      expect(track).toHaveBeenCalledWith("filter_change", {
        filter_type: "status",
        filter_value: "completed",
      });
    });
  });

  describe("trackScrollDepth", () => {
    it("should track scroll depth with percentage", () => {
      trackScrollDepth(50);

      expect(track).toHaveBeenCalledWith("scroll_depth", {
        depth: 50,
      });
    });
  });

  describe("trackExternalLink", () => {
    it("should track external link with platform and URL", () => {
      trackExternalLink("linkedin", "https://linkedin.com/in/user");

      expect(track).toHaveBeenCalledWith("external_link", {
        platform: "linkedin",
        url: "https://linkedin.com/in/user",
      });
    });
  });

  describe("trackSearchQuery", () => {
    it("should track search query with query and result count", () => {
      trackSearchQuery("react", 15);

      expect(track).toHaveBeenCalledWith("search_query", {
        query: "react",
        result_count: 15,
      });
    });
  });

  describe("trackArticleView", () => {
    it("should track article view with ID, title, and topic", () => {
      trackArticleView("article-123", "My Article", "technology");

      expect(track).toHaveBeenCalledWith("article_view", {
        article_id: "article-123",
        article_title: "My Article",
        topic: "technology",
      });
    });
  });
});
