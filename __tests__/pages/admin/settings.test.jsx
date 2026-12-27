/**
 * Tests for Admin Settings page
 */

import React from "react";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import "@testing-library/jest-dom";
import AdminSettings, { getServerSideProps } from "@/pages/admin/settings";

// Mock next-auth/react
const mockUseSession = jest.fn();

jest.mock("next-auth/react", () => ({
  useSession: () => mockUseSession(),
  SessionProvider: ({ children }) => children,
}));

// Mock next/router
jest.mock("next/router", () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    pathname: "/admin/settings",
    query: {},
  }),
}));

// Mock AdminLayout
jest.mock("@/components/admin/AdminLayout", () => {
  return function MockAdminLayout({ children, title }) {
    return (
      <div data-testid="admin-layout" data-title={title}>
        {children}
      </div>
    );
  };
});

// Mock the copy editor. The page only switches which key it shows.
jest.mock("@/components/admin/CopySection", () => {
  return function MockCopySection({ pageKey, onError }) {
    return (
      <div data-testid={`${pageKey}-settings`}>
        {pageKey}
        <button onClick={() => onError("Unable to save copy")}>Simulate save failure</button>
      </div>
    );
  };
});

// Mock auth
jest.mock("@/lib/auth", () => ({
  requireAuth: jest.fn(() => Promise.resolve({ props: {} })),
}));

describe("AdminSettings", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockUseSession.mockReturnValue({
      data: { user: { email: "admin@example.com" } },
      status: "authenticated",
    });
  });

  it("dismisses a save error without losing the selected section", () => {
    render(<AdminSettings />);
    fireEvent.click(screen.getByText("About"));
    fireEvent.click(screen.getByText("Simulate save failure"));
    expect(screen.getByText("Unable to save copy")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(screen.queryByText("Unable to save copy")).toBeNull();
    expect(screen.getByTestId("biography-settings")).toBeVisible();
  });

  describe("Loading state", () => {
    it("should show loading spinner when session is loading", () => {
      mockUseSession.mockReturnValue({ status: "loading", data: null });

      const { container } = render(<AdminSettings />);

      expect(container.querySelector(".animate-spin")).toBeInTheDocument();
    });

    it("should show loading when session is null", () => {
      mockUseSession.mockReturnValue({ status: "authenticated", data: null });

      const { container } = render(<AdminSettings />);

      expect(container.querySelector(".animate-spin")).toBeInTheDocument();
    });
  });

  describe("Rendering", () => {
    it("should render with AdminLayout", () => {
      render(<AdminSettings />);

      expect(screen.getByTestId("admin-layout")).toBeInTheDocument();
    });

    it("should set correct title", () => {
      render(<AdminSettings />);

      expect(screen.getByTestId("admin-layout")).toHaveAttribute("data-title", "Settings");
    });

    it("should render all section tabs", () => {
      render(<AdminSettings />);

      expect(screen.getByText("Site")).toBeInTheDocument();
      expect(screen.getByText("Home")).toBeInTheDocument();
      expect(screen.getByText("About")).toBeInTheDocument();
      expect(screen.getByText("Projects")).toBeInTheDocument();
    });

    it("should render Site settings by default", () => {
      render(<AdminSettings />);

      expect(screen.getByTestId("site-settings")).toBeInTheDocument();
    });
  });

  describe("Tab switching", () => {
    it("should switch to Home settings", () => {
      render(<AdminSettings />);

      fireEvent.click(screen.getByText("Home"));

      expect(screen.getByTestId("landing-settings")).toBeInTheDocument();
      expect(screen.queryByTestId("site-settings")).not.toBeInTheDocument();
    });

    it("should switch to About settings", () => {
      render(<AdminSettings />);

      fireEvent.click(screen.getByText("About"));

      expect(screen.getByTestId("biography-settings")).toBeInTheDocument();
    });

    it("should switch to Projects settings", () => {
      render(<AdminSettings />);

      fireEvent.click(screen.getByText("Projects"));

      expect(screen.getByTestId("archive-settings")).toBeInTheDocument();
    });

    it("should switch back to Site settings", () => {
      render(<AdminSettings />);

      fireEvent.click(screen.getByText("Home"));
      fireEvent.click(screen.getByText("Site"));

      expect(screen.getByTestId("site-settings")).toBeInTheDocument();
    });
  });

  describe("getServerSideProps", () => {
    it("should call requireAuth", async () => {
      const { requireAuth } = require("@/lib/auth.js");

      const context = { req: {}, res: {} };
      await getServerSideProps(context);

      expect(requireAuth).toHaveBeenCalledWith(context);
    });

    it("should return props from requireAuth", async () => {
      const result = await getServerSideProps({ req: {}, res: {} });

      expect(result).toEqual({ props: {} });
    });
  });

  describe("Tab styling", () => {
    it("should highlight active tab", () => {
      render(<AdminSettings />);

      const siteTab = screen.getByText("Site");
      const homeTab = screen.getByText("Home");

      // Global should be active by default
      expect(siteTab.className).toContain("bg-[var(--color-primary)]");
      expect(homeTab.className).not.toContain("bg-[var(--color-primary)]");
    });

    it("should update active tab styling on click", () => {
      render(<AdminSettings />);

      const homeTab = screen.getByText("Home");
      fireEvent.click(homeTab);

      expect(homeTab.className).toContain("bg-[var(--color-primary)]");
    });
  });
});
