import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import MediaUpload from "@/components/admin/shared/MediaUpload";
import { notify } from "@/components/admin/notice";

jest.mock("@/components/admin/notice", () => ({ notify: jest.fn() }));

function setup(props = {}) {
  const onChange = jest.fn();
  const { container } = render(
    <MediaUpload label="Project image" value="" onChange={onChange} {...props} />
  );
  const choose = (files) =>
    fireEvent.change(container.querySelector('input[type="file"]'), {
      target: { files },
    });
  return { container, onChange, choose };
}

const photo = new File(["test"], "demo.png", { type: "image/png" });

const originalFetch = global.fetch;
beforeEach(() => {
  global.fetch = jest.fn().mockRejectedValue(new Error("offline"));
});
afterEach(() => {
  global.fetch = originalFetch;
});

it("uploads a data URL and returns the hosted image URL", async () => {
  const url = "/project.png";
  fetch.mockResolvedValue({ ok: true, json: async () => ({ url }) });
  const { choose, onChange, container } = setup();
  const open = jest.spyOn(container.querySelector("input"), "click").mockImplementation(() => {});
  fireEvent.click(screen.getByText("Click to upload"));
  expect(open).toHaveBeenCalledTimes(1);
  choose([photo]);
  expect(screen.getByText("Uploading...")).toBeInTheDocument();
  await waitFor(() => expect(onChange).toHaveBeenCalledWith(url));
  expect(fetch).toHaveBeenCalledWith(
    "/api/admin/upload",
    expect.objectContaining({ method: "POST" })
  );
  expect(JSON.parse(fetch.mock.calls[0][1].body)).toEqual({
    filename: "demo.png",
    type: "image/png",
    file: "data:image/png;base64,dGVzdA==",
  });
  expect(screen.getByText("Click to upload")).toBeInTheDocument();
});

it("ignores a cancelled picker and rejects oversized files before reading", () => {
  const { choose, onChange } = setup();
  choose([]);
  expect(notify).not.toHaveBeenCalled();
  choose([{ size: 10 * 1024 * 1024 + 1 }]);
  expect(notify).toHaveBeenCalledWith(expect.stringContaining("10MB"), "error");
  expect(fetch).not.toHaveBeenCalled();
  expect(onChange).not.toHaveBeenCalled();
});

it.each([
  ["read", "Failed to read file"],
  ["network", "Failed to upload file"],
  ["server", "Quota reached"],
  ["empty", "Upload failed"],
])("preserves the current selection and permits retry on %s errors", async (failure, message) => {
  jest.spyOn(console, "error").mockImplementation(() => {});
  if (failure === "read") {
    jest.spyOn(FileReader.prototype, "readAsDataURL").mockImplementation(() => {
      throw new Error("unreadable");
    });
  } else if (failure !== "network") {
    fetch.mockResolvedValue({
      ok: false,
      json: async () => (failure === "server" ? { message } : {}),
    });
  }
  const { choose, onChange } = setup({ value: "/previous.png" });
  fireEvent.click(screen.getByText("Upload"));
  choose([photo]);
  await waitFor(() => expect(notify).toHaveBeenCalledWith(message, "error"));
  expect(screen.getByText("Click to upload")).toBeInTheDocument();
  expect(screen.getByAltText("Preview")).toHaveAttribute("src", "/previous.png");
  expect(onChange).not.toHaveBeenCalled();
});

it("lets editors paste a URL, hide broken previews and remove the selection", () => {
  const { onChange } = setup({ value: "/previous.png" });
  fireEvent.change(screen.getByRole("textbox"), { target: { value: "/replacement.png" } });
  expect(onChange).toHaveBeenCalledWith("/replacement.png");
  const preview = screen.getByAltText("Preview");
  fireEvent.error(preview);
  expect(preview).not.toBeVisible();
  fireEvent.click(screen.getByText("Upload"));
  fireEvent.click(screen.getByRole("button", { name: "" }));
  expect(onChange).toHaveBeenLastCalledWith("");
  fireEvent.click(screen.getByText("URL"));
  expect(screen.getByRole("textbox")).toBeInTheDocument();
});

it.each(["https://youtu.be/abcdefgh123", "https://youtube.com/watch?v=abcdefgh123&list=demo"])(
  "embeds only the video ID from %s",
  (value) => {
    const { container } = setup({ type: "video", value });
    expect(container.querySelector("iframe")).toHaveAttribute(
      "src",
      "https://www.youtube.com/embed/abcdefgh123"
    );
  }
);
