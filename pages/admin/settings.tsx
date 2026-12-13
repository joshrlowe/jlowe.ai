import { useState } from "react";
import type { GetServerSidePropsContext } from "next";
import { useSession } from "next-auth/react";
import { requireAuth } from "@/lib/auth";
import AdminLayout from "@/components/admin/AdminLayout";
import { Card } from "@/components/admin/ui";
import CopySection from "@/components/admin/CopySection";
import type { CopyKey } from "@/lib/siteCopy";

interface SettingsSection {
  id: CopyKey;
  label: string;
}

export async function getServerSideProps(context: GetServerSidePropsContext) {
  return requireAuth(context);
}

export default function AdminSettings() {
  const { data: session, status } = useSession();
  const [error, setError] = useState("");
  const [activeSection, setActiveSection] = useState<CopyKey>("site");

  const sections: SettingsSection[] = [
    { id: "site", label: "Site" },
    { id: "landing", label: "Home" },
    { id: "biography", label: "About" },
    { id: "archive", label: "Projects" },
  ];

  if (status === "loading" || !session) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center py-20">
          <div className="w-8 h-8 border-4 border-[var(--color-primary)] border-t-transparent rounded-full animate-spin"></div>
        </div>
      </AdminLayout>
    );
  }

  return (
    <AdminLayout
      title="Settings"
      description="The words on the site. Each section saves on its own."
    >
      {error && (
        <div className="mb-6 flex items-center justify-between rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-red-300">
          <span>{error}</span>
          <button type="button" onClick={() => setError("")} className="text-sm">
            Dismiss
          </button>
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-[14rem_1fr]">
        <nav aria-label="Settings sections" className="flex flex-row gap-2 overflow-x-auto md:flex-col">
          {sections.map((section) => {
            const active = activeSection === section.id;
            return (
              <button
                key={section.id}
                type="button"
                onClick={() => setActiveSection(section.id)}
                aria-current={active ? "true" : undefined}
                className={`whitespace-nowrap rounded-lg px-3 py-2 text-left text-sm font-medium ${
                  active
                    ? "bg-[var(--color-primary)] text-[#03060c]"
                    : "bg-[var(--color-bg-card)] text-[var(--color-text-secondary)] hover:text-[var(--color-text-primary)]"
                }`}
              >
                {section.label}
              </button>
            );
          })}
        </nav>

        <Card>
          <CopySection key={activeSection} pageKey={activeSection} onError={setError} />
        </Card>
      </div>
    </AdminLayout>
  );
}
