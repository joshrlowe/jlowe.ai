import { fireEvent, render, screen } from "@testing-library/react";
import { useSession } from "next-auth/react";
import { requireAuth } from "@/lib/auth";
import Projects, { getServerSideProps } from "@/pages/admin/projects";

jest.mock("next-auth/react", () => ({ useSession: jest.fn() }));
jest.mock("@/lib/auth", () => ({ requireAuth: jest.fn() }));
jest.mock(
  "@/components/admin/AdminLayout",
  () =>
    function Layout({ title, children }) {
      return (
        <main>
          <h1>{title}</h1>
          {children}
        </main>
      );
    }
);
jest.mock(
  "@/components/admin/ProjectsSettingsSection",
  () =>
    function Editor({ onError }) {
      return <button onClick={() => onError("Save failed")}>Edit projects</button>;
    }
);

test("the projects page returns the server-side auth decision unchanged", async () => {
  const context = { resolvedUrl: "/admin/projects" };
  const redirect = { redirect: { destination: "/admin/login", permanent: false } };
  requireAuth.mockResolvedValue(redirect);
  expect(await getServerSideProps(context)).toEqual(redirect);
  expect(requireAuth).toHaveBeenCalledWith(context);
});

test("the editor is hidden until signed in, then reports dismissible errors", () => {
  useSession.mockReturnValue({ status: "loading", data: null });
  const { rerender } = render(<Projects />);
  expect(screen.queryByRole("button")).toBeNull();
  useSession.mockReturnValue({ status: "unauthenticated", data: null });
  rerender(<Projects />);
  expect(screen.queryByRole("button")).toBeNull();
  useSession.mockReturnValue({ status: "authenticated", data: { user: { role: "admin" } } });
  rerender(<Projects />);
  expect(screen.getByRole("heading", { name: "Projects" })).toBeVisible();
  fireEvent.click(screen.getByText("Edit projects"));
  expect(screen.getByText("Save failed")).toBeVisible();
  fireEvent.click(screen.getByText("Dismiss"));
  expect(screen.queryByText("Save failed")).toBeNull();
  expect(screen.getByText("Edit projects")).toBeEnabled();
});
