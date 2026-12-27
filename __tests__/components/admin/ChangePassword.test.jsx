import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { signOut } from "next-auth/react";
import ChangePassword from "@/components/admin/ChangePassword";

const mockReplace = jest.fn();
jest.mock("next/router", () => ({ useRouter: () => ({ replace: mockReplace }) }));
jest.mock("next-auth/react", () => ({ signOut: jest.fn() }));

const currentPassword = "old".repeat(5);
const newPassword = "new".repeat(5);
const originalFetch = global.fetch;

beforeEach(() => {
  global.fetch = jest.fn();
  signOut.mockResolvedValue({});
});

afterEach(() => {
  global.fetch = originalFetch;
});

function open() {
  render(<ChangePassword email="owner@example.test" />);
  const trigger = screen.getByRole("button", { name: "Change password" });
  fireEvent.click(trigger);
  const current = screen.getByLabelText("Current password");
  const next = screen.getByLabelText("New password");
  const confirm = screen.getByLabelText("Confirm new password");
  fireEvent.change(current, { target: { value: currentPassword } });
  fireEvent.change(next, { target: { value: newPassword } });
  fireEvent.change(confirm, { target: { value: newPassword } });
  return { trigger, current, next, confirm, form: screen.getByRole("form") };
}

test("uses password-manager hints and discards all values when closed", () => {
  const { trigger, current, next, confirm, form } = open();
  expect(current).toHaveFocus();
  expect(current).toHaveAttribute("autocomplete", "current-password");
  expect(next).toHaveAttribute("autocomplete", "new-password");
  expect(confirm).toHaveAttribute("autocomplete", "new-password");
  expect(form.elements.username).toHaveValue("owner@example.test");
  expect(current).toHaveAttribute("type", "password");
  fireEvent.click(screen.getByLabelText("Show passwords"));
  expect(confirm).toHaveAttribute("type", "text");
  fireEvent.keyDown(current, { key: "Enter" });
  expect(form).toBeInTheDocument();
  fireEvent.keyDown(current, { key: "Escape" });
  expect(trigger).toHaveFocus();
  expect(trigger).toHaveAttribute("aria-expanded", "false");
  fireEvent.click(trigger);
  expect(screen.getByLabelText("New password")).toHaveValue("");
  expect(screen.getByLabelText("New password")).toHaveAttribute("type", "password");
  fireEvent.click(screen.getByText("Cancel"));
  fireEvent.click(trigger);
  fireEvent.click(trigger);
  expect(screen.queryByRole("form")).not.toBeInTheDocument();
  expect(fetch).not.toHaveBeenCalled();
});

test("catches typos locally and never posts confirmation failures", () => {
  const { confirm, form } = open();
  fireEvent.change(confirm, { target: { value: "typo" } });
  fireEvent.submit(form);
  expect(screen.getByRole("alert")).toHaveTextContent(/don’t match/);
  expect(fetch).not.toHaveBeenCalled();
});

test("sends a single request, clears the fields and prompts for sign-in after success", async () => {
  const { form, current, next, confirm } = open();
  let finish;
  fetch.mockReturnValue(
    new Promise((resolve) => {
      finish = resolve;
    })
  );
  fireEvent.submit(form);
  expect(screen.getByText("Saving…")).toBeDisabled();
  fireEvent.keyDown(form, { key: "Escape" });
  fireEvent.submit(form);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(fetch).toHaveBeenCalledWith("/api/admin/password", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    redirect: "manual",
    body: JSON.stringify({ currentPassword, newPassword, confirmPassword: newPassword }),
  });
  finish({ status: 204 });
  await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/admin/login?passwordChanged=1"));
  expect(signOut).toHaveBeenCalledWith({ redirect: false });
  for (const input of [current, next, confirm]) expect(input).toHaveValue("");
});

test.each([{ status: 401 }, { status: 0, type: "opaqueredirect" }])(
  "requires fresh sign-in for an expired session",
  async (response) => {
    const { form } = open();
    fetch.mockResolvedValue(response);
    signOut.mockRejectedValueOnce(new Error("session gone"));
    fireEvent.submit(form);
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/admin/login"));
    expect(screen.getByLabelText("Current password")).toHaveValue("");
  }
);

test("shows validation errors and handles unexpected server and network failures", async () => {
  const { form } = open();
  fetch
    .mockResolvedValueOnce({
      status: 400,
      json: async () => ({ error: "Check your current password." }),
    })
    .mockResolvedValueOnce({
      status: 503,
      json: async () => {
        throw new Error("offline");
      },
    })
    .mockRejectedValueOnce(new Error("offline"));
  fireEvent.submit(form);
  expect(await screen.findByRole("alert")).toHaveTextContent("Check your current password.");
  fireEvent.submit(form);
  expect(await screen.findByRole("alert")).toHaveTextContent("Couldn’t change your password");
  fireEvent.submit(form);
  expect(await screen.findByRole("alert")).toHaveTextContent("Check your connection");
  expect(signOut).not.toHaveBeenCalled();
  expect(mockReplace).not.toHaveBeenCalled();
});
