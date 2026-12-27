import { act, fireEvent, render, screen } from "@testing-library/react";
import AdminNotice from "@/components/admin/AdminNotice";
import { notify } from "@/components/admin/notice";

it("announces the latest save result, supports dismissal and unsubscribes on unmount", () => {
  const remove = jest.spyOn(window, "removeEventListener");
  const { unmount } = render(<AdminNotice />);
  expect(screen.queryByRole("status")).toBeNull();
  act(() => notify("Unable to save", "error"));
  expect(screen.getByRole("status")).toHaveTextContent("Unable to save");
  act(() => notify("Saved"));
  expect(screen.getByRole("status")).toHaveTextContent("Saved");
  fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
  expect(screen.queryByRole("status")).toBeNull();
  unmount();
  expect(remove).toHaveBeenCalledWith("admin-notice", expect.any(Function));
});
