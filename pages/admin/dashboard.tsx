import { useEffect, useState } from "react";
import type { GetServerSidePropsContext } from "next";
import { signOut, useSession } from "next-auth/react";
import { requireAuth } from "@/lib/auth";
import AdminLayout from "@/components/admin/AdminLayout";
import ChangePassword from "@/components/admin/ChangePassword";
import Authenticator from "@/components/admin/Authenticator";
import { adminStyles, Card, EmptyState } from "@/components/admin/ui";
import Link from "next/link";

interface DashboardStats {
  totalProjects: number;
  published: number;
  drafts: number;
  other: number;
}

interface ActivityRow {
  type: string;
  title: string;
  status: string;
  updatedAt: string;
}

export async function getServerSideProps(context: GetServerSidePropsContext) {
  return requireAuth(context, { enrollmentScreen: true });
}

export default function AdminDashboard({ enrollmentOnly = false }: { enrollmentOnly?: boolean }) {
  if (enrollmentOnly) {
    return (
      <main className="admin-aurora min-h-screen bg-[var(--color-bg-dark)] px-5 py-16">
        <div className="mx-auto max-w-lg">
          <Card className="space-y-5 p-6 sm:p-8">
            <h1 className="text-2xl font-semibold text-[var(--color-primary)]">
              Secure your admin account
            </h1>
            <p className="text-sm text-[var(--color-text-secondary)]">
              Set up an authenticator and save your recovery codes to unlock the dashboard. After
              setup, sign in again with a fresh code.
            </p>
            <Authenticator />
            <button
              type="button"
              className="block text-sm underline"
              onClick={() => signOut({ callbackUrl: "/admin/login" })}
            >
              Sign out
            </button>
          </Card>
        </div>
      </main>
    );
  }
  return <DashboardContent />;
}

function DashboardContent() {
  const { data: session, status } = useSession();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [recentActivity, setRecentActivity] = useState<ActivityRow[]>([]);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      const projectsRes = await fetch("/api/admin/summary");
      if (!projectsRes.ok) throw new Error("Failed to load summary");
      const summary = (await projectsRes.json()) as {
        total: number;
        published: number;
        drafts: number;
        other: number;
        recent: ActivityRow[];
      };

      setStats({
        totalProjects: summary.total,
        published: summary.published,
        drafts: summary.drafts,
        other: summary.other,
      });
      setRecentActivity(summary.recent);
    } catch (error) {
      console.error("Failed to load dashboard data:", error);
    } finally {
      setLoading(false);
    }
  };

  if (status === "loading" || loading) {
    return (
      <AdminLayout>
        <div className="flex items-center justify-center py-20">
          <div className="w-8 h-8 border-4 border-[var(--color-primary)] border-t-transparent rounded-full animate-spin"></div>
        </div>
      </AdminLayout>
    );
  }

  const statCards = [
    {
      label: "Total Projects",
      value: stats?.totalProjects || 0,
      color: "text-[var(--color-text-primary)]",
    },
    {
      label: "Published",
      value: stats?.published || 0,
      color: "text-green-400",
    },
    { label: "Drafts", value: stats?.drafts || 0, color: "text-yellow-400" },
    { label: "Other", value: stats?.other || 0, color: "text-gray-400" },
  ];

  return (
    <AdminLayout title="Dashboard" description="What is on the site, and what changed last.">
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {statCards.map((stat) => (
            <Card key={stat.label} className="p-5">
              <div className="mb-1 text-sm text-[var(--color-text-muted)]">{stat.label}</div>
              <div className={`text-3xl font-bold ${stat.color}`}>{stat.value}</div>
            </Card>
          ))}
        </div>

        <Card>
          <h2 className="mb-4 text-lg font-semibold text-[var(--color-text-primary)]">
            Quick actions
          </h2>
          <div className="flex flex-wrap gap-3">
            <Link href="/admin/projects" className={adminStyles.buttonPrimary}>
              Projects
            </Link>
            <Link href="/admin/settings" className={adminStyles.buttonSecondary}>
              Settings
            </Link>
            <ChangePassword email={session?.user?.email ?? ""} />
            <Authenticator />
          </div>
        </Card>

        <Card>
          <h2 className="mb-4 text-lg font-semibold text-[var(--color-text-primary)]">
            Recent projects
          </h2>
          {recentActivity.length === 0 ? (
            <EmptyState>No projects yet.</EmptyState>
          ) : (
            <div className="space-y-4">
              {recentActivity.map((activity, i) => (
                <div
                  key={i}
                  className="flex items-center justify-between p-4 rounded-lg bg-[var(--color-bg-darker)]"
                >
                  <div className="font-medium text-[var(--color-text-primary)]">
                    {activity.title}
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`px-2 py-1 text-xs rounded-full ${
                        activity.status === "Published"
                          ? "bg-green-500/10 text-green-400"
                          : "bg-gray-500/10 text-gray-400"
                      }`}
                    >
                      {activity.status}
                    </span>
                    <span className="text-sm text-[var(--color-text-muted)]">
                      {new Date(activity.updatedAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </AdminLayout>
  );
}
