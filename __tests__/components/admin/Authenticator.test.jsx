import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { signOut } from "next-auth/react";
import Authenticator from "@/components/admin/Authenticator";
import AdminLogin from "@/pages/admin/login";
import { signIn } from "next-auth/react";

const mockReplace = jest.fn();
const mockQuery = {};
jest.mock("next/router", () => ({
  useRouter: () => ({ query: mockQuery, replace: mockReplace, push: jest.fn() }),
}));
jest.mock("next-auth/react", () => ({
  signOut: jest.fn(),
  signIn: jest.fn(),
  useSession: () => ({ status: "unauthenticated" }),
}));
jest.mock("qrcode.react", () => ({ QRCodeSVG: () => <svg /> }));
const original = global.fetch;
const ok = (data) => ({ ok: true, status: 200, json: async () => data });
beforeEach(() => {
  global.fetch = jest.fn();
  signOut.mockResolvedValue({});
  delete mockQuery.enrolled;
});
afterEach(() => {
  global.fetch = original;
});
const open = () => fireEvent.click(screen.getByText("Two-step verification"));
async function setup(enabled = false) {
  render(<Authenticator />);
  fetch
    .mockResolvedValueOnce(ok({ enabled }))
    .mockResolvedValueOnce(
      ok({ uri: "test", seed: "fixture", codes: ["one", "two"], challenge: "setup" })
    );
  open();
  fireEvent.click(
    await screen.findByText(enabled ? "Replace authenticator" : "Set up authenticator")
  );
  return screen.findByRole("form");
}
test("setup can be canceled and secrets are forgotten", async () => {
  await setup(true);
  expect(screen.getByText("fixture")).toBeInTheDocument();
  fireEvent.click(screen.getByText("Cancel"));
  expect(screen.queryByText("fixture")).toBeNull();
  fetch.mockResolvedValueOnce(ok({ enabled: true }));
  open();
  await screen.findByText("Authenticator enabled");
  open();
  expect(screen.queryByText("Authenticator enabled")).toBeNull();
});
test("double submission is blocked and a successful change returns to login", async () => {
  const form = await setup();
  let done;
  fetch.mockReturnValueOnce(
    new Promise((resolve) => {
      done = resolve;
    })
  );
  signOut.mockRejectedValueOnce(new Error());
  fireEvent.submit(form);
  fireEvent.submit(form);
  expect(screen.getByText("Saving…")).toBeDisabled();
  expect(fetch).toHaveBeenCalledTimes(3);
  done({ status: 204 });
  await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/admin/login?enrolled=1"));
  expect(screen.queryByText("fixture")).toBeNull();
});
test("network and server failures are visible", async () => {
  render(<Authenticator />);
  fetch
    .mockRejectedValueOnce(new Error())
    .mockResolvedValueOnce({ ...ok({}), ok: false })
    .mockResolvedValueOnce({ ...ok({ error: "Expired" }), ok: false });
  open();
  expect(await screen.findByRole("alert")).toHaveTextContent(/connection/);
  open();
  expect(await screen.findByRole("alert")).toHaveTextContent(/Could not update/);
  open();
  expect(await screen.findByRole("alert")).toHaveTextContent("Expired");
});
test.each([{ status: 401 }, { type: "opaqueredirect" }])(
  "requires login for a stale session",
  async (response) => {
    render(<Authenticator />);
    fetch.mockResolvedValueOnce(response);
    open();
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/admin/login"));
  }
);
test("login submits an optional factor and clears values before recovery", async () => {
  mockQuery.enrolled = "1";
  render(<AdminLogin />);
  expect(screen.getByRole("status")).toHaveTextContent("Authenticator enabled");
  signIn.mockResolvedValueOnce({ error: "Try again" });
  const input = screen.getByLabelText(/Authenticator or recovery/);
  fireEvent.change(input, { target: { value: "fixture" } });
  fireEvent.submit(input.form);
  await screen.findByText("Try again");
  expect(signIn).toHaveBeenCalledWith("credentials", expect.objectContaining({ code: "fixture" }));
  fireEvent.click(screen.getByText("Forgot password?"));
  fireEvent.click(screen.getByText("Back to login"));
  expect(screen.getByLabelText(/Authenticator or recovery/)).toHaveValue("");
});
test("recovery validates locally, handles failures then requests a fresh login", async () => {
  render(<AdminLogin />);
  fireEvent.click(screen.getByText("Forgot password?"));
  const form = screen.getByRole("form");
  fireEvent.submit(form);
  expect(screen.getByRole("alert")).toHaveTextContent("at least");
  expect(fetch).not.toHaveBeenCalled();
  for (const name of ["newPassword", "confirmation"])
    fireEvent.change(form.elements[name], { target: { value: "fixture".repeat(3) } });
  fetch
    .mockResolvedValueOnce(ok({ error: "Retry" }))
    .mockResolvedValueOnce(ok({}))
    .mockRejectedValueOnce(new Error());
  for (const message of ["Retry", "Could not reset", "Check your connection"]) {
    fireEvent.submit(form);
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
  }
  let done;
  fetch.mockReturnValueOnce(
    new Promise((resolve) => {
      done = resolve;
    })
  );
  fireEvent.submit(form);
  expect(screen.getByText("Saving…")).toBeDisabled();
  fireEvent.submit(form);
  expect(fetch).toHaveBeenCalledTimes(4);
  done({ status: 204 });
  expect(await screen.findByRole("status")).toHaveTextContent(/fresh authenticator/);
});
