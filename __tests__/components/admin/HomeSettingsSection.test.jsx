/**
 * Tests for HomeSettingsSection admin component
 *
 * Tests the main home settings section with tabbed navigation
 */

import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import HomeSettingsSection from "../../../components/admin/HomeSettingsSection";

// Mock ToastProvider
const mockShowToast = jest.fn();
jest.mock("../../../components/admin/ToastProvider", () => ({
  useToast: () => ({ showToast: mockShowToast }),
}));

// Mock shared components
jest.mock("../../../components/admin/shared", () => ({
  LoadingSpinner: () => <div data-testid="loading-spinner">Loading...</div>,
  adminStyles: {
    tabActive: "tab-active",
    tabInactive: "tab-inactive",
    buttonPrimary: "btn-primary",
  },
}));

// Mock home tabs
jest.mock("../../../components/admin/home", () => ({
  WelcomeTab: ({ welcomeData, setWelcomeData, saving, onSave }) => (
    <div data-testid="welcome-tab">
      <input
        data-testid="welcome-name"
        value={welcomeData.name}
        onChange={(e) => setWelcomeData({ ...welcomeData, name: e.target.value })}
      />
      <button data-testid="save-welcome" onClick={onSave} disabled={saving}>
        {saving ? "Saving..." : "Save"}
      </button>
    </div>
  ),
  HeroTab: ({ homeContent, setHomeContent, saving, onSave }) => (
    <div data-testid="hero-tab">
      <input
        data-testid="hero-title"
        value={homeContent.heroTitle}
        onChange={(e) => setHomeContent({ ...homeContent, heroTitle: e.target.value })}
      />
      <button data-testid="save-hero" onClick={onSave} disabled={saving}>
        Save
      </button>
    </div>
  ),
  GitHubTab: ({ homeContent, saving, onSave }) => (
    <div data-testid="github-tab">
      <button data-testid="save-github" onClick={onSave} disabled={saving}>
        Save
      </button>
    </div>
  ),
}));

// Mock fetch
global.fetch = jest.fn();

describe("HomeSettingsSection", () => {
  const mockOnError = jest.fn();

  beforeEach(() => {
    jest.clearAllMocks();
    // Default successful fetch responses
    global.fetch.mockImplementation((url) => {
      if (url.includes("/api/welcome")) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              name: "Josh Lowe",
              briefBio: "AI Engineer",
              callToAction: "Building AI",
            }),
        });
      }
      if (url.includes("/api/admin/page-content")) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              content: {
                typingIntro: "I build...",
                heroTitle: "AI systems",
                typingStrings: ["intelligent", "systems"],
                primaryCta: { text: "View Work", href: "/projects" },
                secondaryCta: { text: "Contact", href: "/contact" },
                techBadges: [{ name: "React", color: "#61DAFB" }],
              },
            }),
        });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve({}) });
    });
  });

  describe("Loading state", () => {
    it("should show loading spinner while fetching data", async () => {
      // Make fetch hang
      global.fetch.mockImplementation(() => new Promise(() => {}));

      render(<HomeSettingsSection onError={mockOnError} />);

      expect(screen.getByTestId("loading-spinner")).toBeInTheDocument();
    });
  });

  describe("Tab navigation", () => {
    it("should render all tabs", async () => {
      render(<HomeSettingsSection onError={mockOnError} />);

      await waitFor(() => {
        expect(screen.getByText("Welcome Info")).toBeInTheDocument();
      });

      expect(screen.getByText("Hero Section")).toBeInTheDocument();
      expect(screen.getByText("GitHub Section")).toBeInTheDocument();
    });

    it("should show Hero tab by default", async () => {
      render(<HomeSettingsSection onError={mockOnError} />);

      await waitFor(() => {
        expect(screen.getByTestId("hero-tab")).toBeInTheDocument();
      });
    });

    it("should switch to Welcome tab when clicked", async () => {
      render(<HomeSettingsSection onError={mockOnError} />);

      await waitFor(() => {
        expect(screen.getByText("Welcome Info")).toBeInTheDocument();
      });

      fireEvent.click(screen.getByText("Welcome Info"));

      await waitFor(() => {
        expect(screen.getByTestId("welcome-tab")).toBeInTheDocument();
      });
    });

    it("should switch to GitHub tab when clicked", async () => {
      render(<HomeSettingsSection onError={mockOnError} />);

      await waitFor(() => {
        expect(screen.getByText("GitHub Section")).toBeInTheDocument();
      });

      fireEvent.click(screen.getByText("GitHub Section"));

      await waitFor(() => {
        expect(screen.getByTestId("github-tab")).toBeInTheDocument();
      });
    });
  });

  describe("Data fetching", () => {
    it("should fetch welcome data on mount", async () => {
      render(<HomeSettingsSection onError={mockOnError} />);

      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith("/api/welcome");
      });
    });

    it("should fetch home content on mount", async () => {
      render(<HomeSettingsSection onError={mockOnError} />);

      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith("/api/admin/page-content?pageKey=home");
      });
    });

    it("should call onError when fetch fails", async () => {
      global.fetch.mockRejectedValue(new Error("Network error"));

      render(<HomeSettingsSection onError={mockOnError} />);

      await waitFor(() => {
        expect(mockOnError).toHaveBeenCalledWith("Failed to load home page data");
      });
    });
  });

  describe("Save welcome data", () => {
    it("should save welcome data successfully", async () => {
      render(<HomeSettingsSection onError={mockOnError} />);

      // Wait for data to load, then switch to Welcome tab (no longer default)
      await waitFor(() => {
        expect(screen.getByText("Welcome Info")).toBeInTheDocument();
      });

      fireEvent.click(screen.getByText("Welcome Info"));

      await waitFor(() => {
        expect(screen.getByTestId("welcome-tab")).toBeInTheDocument();
      });

      fireEvent.click(screen.getByTestId("save-welcome"));

      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith("/api/admin/welcome", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: expect.any(String),
        });
      });

      await waitFor(() => {
        expect(mockShowToast).toHaveBeenCalledWith("Welcome data saved!", "success");
      });
    });

    it("should show error toast when save fails", async () => {
      global.fetch.mockImplementation((url) => {
        if (url.includes("/api/admin/welcome")) {
          return Promise.resolve({ ok: false });
        }
        return Promise.resolve({
          ok: true,
          json: () => Promise.resolve({}),
        });
      });

      render(<HomeSettingsSection onError={mockOnError} />);

      // Wait for data to load, then switch to Welcome tab (no longer default)
      await waitFor(() => {
        expect(screen.getByText("Welcome Info")).toBeInTheDocument();
      });

      fireEvent.click(screen.getByText("Welcome Info"));

      await waitFor(() => {
        expect(screen.getByTestId("welcome-tab")).toBeInTheDocument();
      });

      fireEvent.click(screen.getByTestId("save-welcome"));

      await waitFor(() => {
        expect(mockShowToast).toHaveBeenCalledWith("Failed to save welcome data", "error");
      });
    });
  });

  describe("Save home content", () => {
    it("restores the save button after a failed content update", async () => {
      render(<HomeSettingsSection onError={mockOnError} />);
      fireEvent.click(await screen.findByText("Hero Section"));
      const save = screen.getByTestId("save-hero");
      global.fetch.mockResolvedValueOnce({ ok: false });
      fireEvent.click(save);
      await waitFor(() =>
        expect(mockShowToast).toHaveBeenCalledWith("Failed to save content", "error")
      );
      expect(save).toBeEnabled();
    });

    it("should save hero content successfully", async () => {
      render(<HomeSettingsSection onError={mockOnError} />);

      await waitFor(() => {
        expect(screen.getByText("Hero Section")).toBeInTheDocument();
      });

      fireEvent.click(screen.getByText("Hero Section"));

      await waitFor(() => {
        expect(screen.getByTestId("hero-tab")).toBeInTheDocument();
      });

      fireEvent.click(screen.getByTestId("save-hero"));

      await waitFor(() => {
        expect(global.fetch).toHaveBeenCalledWith("/api/admin/page-content", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: expect.any(String),
        });
      });

      await waitFor(() => {
        expect(mockShowToast).toHaveBeenCalledWith("Home content saved!", "success");
      });
    });
  });
});
