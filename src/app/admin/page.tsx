import { requireAdmin } from "@/lib/auth/require-admin";

export default async function AdminDashboardPage() {
  const { admin } = await requireAdmin();

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          Admin Dashboard
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Signed in as <span className="font-medium text-foreground">{admin.email}</span> ({admin.role}).
        </p>
      </div>
      <div className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
        Phase 2 authentication and database RLS boundary are active. Content CRUD editors will be added in Phase 4.
      </div>
    </div>
  );
}
