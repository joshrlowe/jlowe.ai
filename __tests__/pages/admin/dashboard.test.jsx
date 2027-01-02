/**
 * Tests for Admin Dashboard page
 */

import React from "react";
import { render, screen, waitFor, act } from "@testing-library/react";
import "@testing-library/jest-dom";
import AdminDashboard, { getServerSideProps } from "@/pages/admin/dashboard";

// Mock next-auth/react
const mockUseSession = jest.fn();

jest.mock("next-auth/react", () => ({
  signOut: jest.fn(),
  useSession: () => mockUseSession(),
  SessionProvider: ({ children }) => children,
}));

// Mock next/router
jest.mock("next/router", () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    pathname: "/admin/dashboard",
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

// Mock auth
jest.mock("@/lib/auth", () => ({
  requireAuth: jest.fn(() => Promise.resolve({ props: {} })),
}));

// Mock fetch
global.fetch = jest.fn();

describe("AdminDashboard", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.spyOn(console, "error").mockImplementation(() => {});
    mockUseSession.mockReturnValue({ status: "authenticated" });

    // Mock successful fetch response
    global.fetch.mockResolvedValue({
      ok: true,
      json: () =>
        Promise.resolve({
          total: 3,
          published: 2,
          drafts: 1,
          other: 0,
          recent: [{ title: "Project 1", status: "Published", updatedAt: "2024-01-15" }],
        }),
    });
  });

  afterEach(() => {
    console.error.mockRestore();
  });

  describe("Loading state", () => {
    it("should show loading spinner when session is loading", () => {
      mockUseSession.mockReturnValue({ status: "loading" });

      const { container } = render(<AdminDashboard />);

      expect(container.querySelector(".animate-spin")).toBeInTheDocument();
    });
  });

  describe("AdminLayout", () => {
    it("should render with AdminLayout wrapper", () => {
      // Loading state still renders AdminLayout
      mockUseSession.mockReturnValue({ status: "loading" });

      render(<AdminDashboard />);

      expect(screen.getByTestId("admin-layout")).toBeInTheDocument();
    });
  });

  describe("getServerSideProps", () => {
    it("should call requireAuth", async () => {
      const { requireAuth } = require("@/lib/auth.js");

      const context = { req: {}, res: {} };
      await getServerSideProps(context);

      expect(requireAuth).toHaveBeenCalledWith(context, { enrollmentScreen: true });
    });

    it("should return props from requireAuth", async () => {
      const result = await getServerSideProps({ req: {}, res: {} });

      expect(result).toEqual({ props: {} });
    });
  });

  describe("API fetch", () => {
    it("should fetch projects on mount", async () => {
      await act(async () => {
        render(<AdminDashboard />);
      });

      expect(global.fetch).toHaveBeenCalledWith("/api/admin/summary");
    });

    it("should handle fetch error gracefully", async () => {
      global.fetch.mockRejectedValue(new Error("Fetch failed"));

      await act(async () => {
        render(<AdminDashboard />);
      });

      expect(console.error).toHaveBeenCalled();
    });
  });
});

test("the enrollment screen has no project data or admin navigation", async () => {
  const { signOut } = require("next-auth/react");
  render(<AdminDashboard enrollmentOnly />);
  expect(screen.getByText("Secure your admin account")).toBeVisible();
  expect(screen.getByRole("button", { name: "Two-step verification" })).toBeVisible();
  expect(screen.queryByText("Recent projects")).toBeNull();
  await act(async () => screen.getByRole("button", { name: "Sign out" }).click());
  expect(signOut).toHaveBeenCalledWith({ callbackUrl: "/admin/login" });
});
