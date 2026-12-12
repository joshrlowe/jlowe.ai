/**
 * Tests for AdminSidebar component
 */
import React from "react";
import { render, screen, fireEvent } from "@testing-library/react";
import "@testing-library/jest-dom";
import AdminSidebar from "@/components/admin/AdminSidebar";

// Mock next/router
const mockRouter = {
  pathname: "/admin/dashboard",
  push: jest.fn(),
};
jest.mock("next/router", () => ({
  useRouter: () => mockRouter,
}));

// Mock next-auth/react
const mockSignOut = jest.fn();
jest.mock("next-auth/react", () => ({
  signOut: (...args) => mockSignOut(...args),
}));

describe("AdminSidebar", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockRouter.pathname = "/admin/dashboard";
  });

  it("renders the sidebar", () => {
    render(<AdminSidebar />);
    expect(screen.getByText("Editor")).toBeInTheDocument();
  });

  it("renders all navigation items", () => {
    render(<AdminSidebar />);
    expect(screen.getByText("Dashboard")).toBeInTheDocument();
    expect(screen.getByText("Projects")).toBeInTheDocument();
    expect(screen.getByText("Settings")).toBeInTheDocument();
    expect(screen.queryByText("Articles")).not.toBeInTheDocument();
    expect(screen.queryByText("Comments")).not.toBeInTheDocument();
  });

  it("renders logout button", () => {
    render(<AdminSidebar />);
    expect(screen.getByText("Log out")).toBeInTheDocument();
  });

  it("renders view site link", () => {
    render(<AdminSidebar />);
    expect(screen.getByText("View site")).toBeInTheDocument();
  });

  it("highlights active navigation item", () => {
    mockRouter.pathname = "/admin/projects";
    render(<AdminSidebar />);

    const projectsLink = screen.getByText("Projects").closest("a");
    expect(projectsLink).toHaveClass("bg-[var(--color-primary)]/15");
  });

  it("toggles mobile menu when button is clicked", () => {
    render(<AdminSidebar />);

    const toggleButton = screen.getByLabelText("Toggle menu");
    const sidebar = screen.getByRole("complementary");

    // Initially sidebar is translated off-screen on mobile
    expect(sidebar).toHaveClass("-translate-x-full");

    // Click toggle button
    fireEvent.click(toggleButton);

    // Now sidebar should be visible
    expect(sidebar).toHaveClass("translate-x-0");
  });

  it("closes sidebar when clicking overlay", () => {
    render(<AdminSidebar />);

    // Open the sidebar first
    const toggleButton = screen.getByLabelText("Toggle menu");
    fireEvent.click(toggleButton);

    // Now click the overlay
    const overlay = document.querySelector(".bg-black\\/50");
    expect(overlay).toBeInTheDocument();
    fireEvent.click(overlay);

    // Sidebar should be closed
    const sidebar = screen.getByRole("complementary");
    expect(sidebar).toHaveClass("-translate-x-full");
  });

  it("closes sidebar when clicking a nav link", () => {
    render(<AdminSidebar />);

    // Open the sidebar first
    const toggleButton = screen.getByLabelText("Toggle menu");
    fireEvent.click(toggleButton);

    // Click a nav link
    const dashboardLink = screen.getByText("Dashboard");
    fireEvent.click(dashboardLink);

    // Sidebar should be closed
    const sidebar = screen.getByRole("complementary");
    expect(sidebar).toHaveClass("-translate-x-full");
  });

  it("calls signOut when logout button is clicked", () => {
    render(<AdminSidebar />);

    const logoutButton = screen.getByText("Log out");
    fireEvent.click(logoutButton);

    expect(mockSignOut).toHaveBeenCalledWith({ callbackUrl: "/admin/login" });
  });

  it("keeps a menu button for small screens", () => {
    render(<AdminSidebar />);
    expect(screen.getByRole("button", { name: "Toggle menu" })).toHaveTextContent("Menu");
  });

  it("applies correct styling to inactive nav items", () => {
    mockRouter.pathname = "/admin/dashboard";
    render(<AdminSidebar />);

    const projectsLink = screen.getByText("Projects").closest("a");
    expect(projectsLink).toHaveClass("text-[var(--color-text-secondary)]");
  });
});
