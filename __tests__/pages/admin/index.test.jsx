import React from "react";
import { render, waitFor } from "@testing-library/react";
import AdminDashboard, { getServerSideProps } from "../../../pages/admin/index";
import { requireAuth } from "@/lib/auth";

jest.mock("@/lib/auth", () => ({ requireAuth: jest.fn() }));

// Mock next/router
const mockReplace = jest.fn();
jest.mock("next/router", () => ({
  useRouter: () => ({
    replace: mockReplace,
    pathname: "/admin",
    push: jest.fn(),
  }),
}));

describe("AdminDashboard (index)", () => {
  it("passes the server-side authentication redirect through before rendering", async () => {
    const redirect = { redirect: { destination: "/admin/login", permanent: false } };
    requireAuth.mockResolvedValue(redirect);
    const context = { req: {}, res: {} };
    await expect(getServerSideProps(context)).resolves.toBe(redirect);
    expect(requireAuth).toHaveBeenCalledWith(context);
  });
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("should redirect to /admin/dashboard", async () => {
    render(<AdminDashboard />);

    await waitFor(() => {
      expect(mockReplace).toHaveBeenCalledWith("/admin/dashboard");
    });
  });

  it("should return null (no visible content)", () => {
    const { container } = render(<AdminDashboard />);
    expect(container.firstChild).toBeNull();
  });
});
