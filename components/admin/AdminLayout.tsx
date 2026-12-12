import type { ReactNode } from "react";
import AdminNotice from "./AdminNotice";
import AdminSidebar from "./AdminSidebar";

interface AdminLayoutProps {
  children?: ReactNode;
  title?: string;
  description?: string;
}

export default function AdminLayout({
  children,
  title = "Admin",
  description,
}: AdminLayoutProps) {
  return (
    <div className="admin-aurora min-h-screen bg-[var(--color-bg-dark)] text-[var(--color-text-primary)]">
      <AdminSidebar />
      <div className="md:pl-64">
        <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 md:px-8">
          {title ? (
            <header className="mb-8">
              <p className="text-xs font-medium uppercase tracking-[0.16em] text-[var(--color-text-muted)]">
                Admin
              </p>
              <h1 className="mt-2 font-heading text-3xl tracking-[-0.035em] text-[var(--color-primary)]">
                {title}
              </h1>
              {description ? (
                <p className="mt-2 max-w-2xl text-[var(--color-text-secondary)]">{description}</p>
              ) : null}
            </header>
          ) : null}
          <AdminNotice />
          {children}
        </div>
      </div>
    </div>
  );
}
