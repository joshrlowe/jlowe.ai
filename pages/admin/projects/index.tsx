/**
 * Admin Projects Page
 *
 * Standalone page for managing projects
 */

import { useSession } from "next-auth/react";
import type { GetServerSidePropsContext } from "next";
import { requireAuth } from "@/lib/auth";
import AdminLayout from "@/components/admin/AdminLayout";
import ProjectsSettingsSection from "@/components/admin/ProjectsSettingsSection";
import { Card } from "@/components/admin/ui";
import { useState } from "react";

export async function getServerSideProps(context: GetServerSidePropsContext) {
  return requireAuth(context);
}

export default function AdminProjectsPage() {
  const { data: session, status } = useSession();
  const [error, setError] = useState("");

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
    <AdminLayout title="Projects" description="Create, edit, and publish the work shown on the site.">
      {error && (
        <div className="mb-6 flex items-center justify-between rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-red-300">
          <span>{error}</span>
          <button type="button" onClick={() => setError("")} className="text-sm">
            Dismiss
          </button>
        </div>
      )}

      <Card>
        <ProjectsSettingsSection onError={setError} />
      </Card>
    </AdminLayout>
  );
}
