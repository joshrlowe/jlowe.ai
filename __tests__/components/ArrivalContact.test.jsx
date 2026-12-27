import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { Contact } from "@/components/_design/stellar/Contact";
import { ContactOpen } from "@/components/_design/stellar/Layout";

const address = "contact@example.test";
const landing = {
  email: address,
  contactHeading: "Contact us",
  sendLabel: "Write a message",
};
const message = { name: "Reader", email: "reader@example.test", message: "Can we talk?" };

function openForm() {
  const onOpen = jest.fn();
  const { container } = render(
    <ContactOpen.Provider value={onOpen}>
      <Contact landing={landing} />
    </ContactOpen.Provider>
  );
  const dialog = container.querySelector("dialog");
  dialog.showModal = () => {
    dialog.open = true;
  };
  dialog.close = () => {
    dialog.open = false;
    dialog.dispatchEvent(new Event("close"));
  };
  fireEvent.click(screen.getByRole("button", { name: "Write a message" }));
  for (const [name, value] of Object.entries(message)) {
    fireEvent.change(dialog.querySelector(`[name="${name}"]`), { target: { value } });
  }
  return {
    onOpen,
    dialog,
    submit: () => fireEvent.click(within(dialog).getByRole("button", { name: "Send message" })),
  };
}

const originalFetch = global.fetch;
beforeEach(() => {
  global.fetch = jest.fn().mockRejectedValue(new Error("offline"));
});

afterEach(() => {
  global.fetch = originalFetch;
});

test("sends the entered message once, shows confirmation and reopens with a clean form", async () => {
  const { dialog, onOpen, submit } = openForm();
  expect(onOpen).toHaveBeenCalledWith(true);
  fetch.mockResolvedValue({ ok: true, json: async () => ({ ok: true }) });
  submit();
  expect(screen.getByRole("button", { name: /Sending/ })).toBeDisabled();
  expect(await screen.findByRole("heading", { name: "Message sent" })).toBeVisible();
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(fetch).toHaveBeenCalledWith(
    "/api/contact/message",
    expect.objectContaining({
      method: "POST",
      headers: { "Content-Type": "application/json" },
    })
  );
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({ ...message, website: "" });
  fireEvent.click(screen.getByRole("button", { name: "Close message form" }));
  expect(onOpen).toHaveBeenLastCalledWith(false);
  fireEvent.click(screen.getByRole("button", { name: "Write a message" }));
  expect(screen.getByLabelText("Your name")).toHaveValue("");
  fireEvent.click(dialog);
  expect(dialog.open).toBe(false);
});

test("whitespace-only input is rejected before contacting the API", () => {
  const { submit } = openForm();
  fireEvent.change(screen.getByLabelText("Message"), { target: { value: "   " } });
  submit();
  expect(screen.getByRole("alert")).toHaveTextContent(/enter your name and message/);
  expect(fetch).not.toHaveBeenCalled();
});

test.each([
  [400, /check your name/],
  [429, /try again later/],
  [503, /contact@example.test/],
  [200, /contact@example.test/],
  [null, /contact@example.test/],
])(
  "preserves the draft and allows retries after an unsuccessful send (%s)",
  async (status, notice) => {
    if (status)
      fetch.mockResolvedValue({ status, ok: status === 200, json: async () => ({ ok: false }) });
    const { submit } = openForm();
    submit();
    expect(await screen.findByRole("alert")).toHaveTextContent(notice);
    expect(screen.getByLabelText("Message")).toHaveValue(message.message);
    expect(screen.getByRole("button", { name: "Send message" })).toBeEnabled();
  }
);

test("copy feedback expires, and visitors can still use the email link if clipboard access fails", async () => {
  jest.useFakeTimers();
  const writeText = jest.fn().mockResolvedValueOnce().mockRejectedValueOnce(new Error("blocked"));
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
  try {
    render(<Contact landing={landing} />);
    expect(screen.getByRole("link", { name: "Email" })).toHaveAttribute(
      "href",
      "mailto:" + address
    );
    const copy = screen.getByRole("button", { name: "Copy email address" });
    await act(async () => {
      fireEvent.click(copy);
    });
    expect(writeText).toHaveBeenCalledWith(address);
    expect(screen.getByRole("status")).toHaveTextContent("Email copied");
    act(() => jest.advanceTimersByTime(2500));
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    await act(async () => {
      fireEvent.click(copy);
    });
    expect(screen.getByRole("status")).toHaveTextContent(address);
  } finally {
    delete navigator.clipboard;
    jest.useRealTimers();
  }
});
