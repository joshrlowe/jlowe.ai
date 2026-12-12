import { ComponentType, useState } from "react";
import type { GetServerSidePropsContext } from "next";
import { useSession } from "next-auth/react";
import { requireAuth } from "@/lib/auth";
import AdminLayout from "@/components/admin/AdminLayout";
import { Card } from "@/components/admin/ui";
import GlobalSettingsSection from "@/components/admin/GlobalSettingsSection";
import HomeSettingsSection from "@/components/admin/HomeSettingsSection";
import AboutSettingsSection from "@/components/admin/AboutSettingsSection";
import ContactSettingsSection from "@/components/admin/ContactSettingsSection";

interface SettingsSectionProps {
  onError: (message: string) => void;
}

interface SettingsSection {
  id: string;
  label: string;
  Component: ComponentType<SettingsSectionProps>;
}

export async function getServerSideProps(context: GetServerSidePropsContext) {
  return requireAuth(context);
}

export default function AdminSettings() {
  const { data: session, status } = useSession();
  const [error, setError] = useState("");
  const [activeSection, setActiveSection] = useState("global");

  const sections: SettingsSection[] = [
    {
      id: "global",
      label: "Global Site Settings",
      Component: GlobalSettingsSection as ComponentType<SettingsSectionProps>,
    },
    {
      id: "home",
      label: "Home Page",
      Component: HomeSettingsSection as ComponentType<SettingsSectionProps>,
    },
    {
      id: "about",
      label: "About Page",
      Component: AboutSettingsSection,
    },
    {
      id: "contact",
      label: "Contact",
      Component: ContactSettingsSection as ComponentType<SettingsSectionProps>,
    },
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
      description="Site, home, about, and contact. Each section saves on its own."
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
          {sections.map((section) => {
            if (section.id !== activeSection) return null;
            const { Component } = section;
            return <Component key={section.id} onError={setError} />;
          })}
        </Card>
      </div>
    </AdminLayout>
  );
}
