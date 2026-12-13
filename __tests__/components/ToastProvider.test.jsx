import React from "react";
import { screen, renderWithoutProviders, renderHook, act } from "@/test-utils";
import { axe, toHaveNoViolations } from "jest-axe";
import ToastProvider, { useToast } from "@/components/admin/ToastProvider";
import { notify } from "@/components/admin/notice";

expect.extend(toHaveNoViolations);

jest.mock("@/components/admin/notice", () => ({
  notify: jest.fn(),
}));

describe("ToastProvider", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it("renders children", () => {
    renderWithoutProviders(
      <ToastProvider>
        <div>Content</div>
      </ToastProvider>
    );
    expect(screen.getByText("Content")).toBeInTheDocument();
  });

  it("throws when useToast is used outside the provider", () => {
    const consoleSpy = jest.spyOn(console, "error").mockImplementation();
    expect(() => {
      renderHook(() => useToast());
    }).toThrow("useToast must be used within ToastProvider");
    consoleSpy.mockRestore();
  });

  it("sends admin notices for each status", () => {
    const wrapper = ({ children }) => <ToastProvider>{children}</ToastProvider>;
    const { result } = renderHook(() => useToast(), { wrapper });

    act(() => {
      result.current.showToast("Saved");
      result.current.showToast("Nope", "error");
    });

    expect(notify).toHaveBeenCalledWith("Saved", "success");
    expect(notify).toHaveBeenCalledWith("Nope", "error");
  });

  it("has no accessibility violations", async () => {
    const { container } = renderWithoutProviders(
      <ToastProvider>
        <div>Content</div>
      </ToastProvider>
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
