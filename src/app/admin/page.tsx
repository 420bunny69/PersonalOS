import Link from "next/link";
import { requireAdmin } from "@/lib/auth/require-admin";
import { getAdminDashboardOverview } from "@/lib/db/admin-dashboard";

export default async function AdminDashboardPage() {
  const { admin } = await requireAdmin();
  const overview = await getAdminDashboardOverview();

  return (
    <div className="space-y-8">
      <div>
        <p className="text-sm font-medium text-primary">Admin workspace</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">
          Welcome back
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Signed in as{" "}
          <span className="font-medium text-foreground">{admin.email}</span>
          {" · "}
          {admin.role}
        </p>
      </div>
      <section
        aria-label="Content overview"
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3"
      >
        {overview.counts.map(({ key, title, published, draft }) => (
          <div
            className="rounded-2xl border border-border bg-card p-5"
            key={key}
          >
            <h2 className="text-sm font-semibold">{title}</h2>
            <dl className="mt-4 grid grid-cols-2 gap-3">
              <div>
                <dt className="text-xs text-muted-foreground">Published</dt>
                <dd className="mt-1 text-2xl font-semibold">{published}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted-foreground">Drafts</dt>
                <dd className="mt-1 text-2xl font-semibold">{draft}</dd>
              </div>
            </dl>
          </div>
        ))}
      </section>
      <section className="grid gap-4 md:grid-cols-2">
        <Link
          className="group rounded-2xl border border-border bg-card p-6 transition hover:border-primary/40"
          href="/admin/projects"
        >
          <p className="text-sm font-medium text-primary">Content editor</p>
          <h2 className="mt-2 text-xl font-semibold">Manage projects</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Create projects, attach images, change display order, and publish
            when ready.
          </p>
          <span className="mt-5 inline-flex text-sm font-medium group-hover:underline">
            Open projects →
          </span>
        </Link>
        <Link
          className="group rounded-2xl border border-border bg-card p-6 transition hover:border-primary/40"
          href="/admin/experience"
        >
          <p className="text-sm font-medium text-primary">Content editor</p>
          <h2 className="mt-2 text-xl font-semibold">Education & activities</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Edit and order education, experience, achievements, and current learning.
          </p>
          <span className="mt-5 inline-flex text-sm font-medium group-hover:underline">
            Open education & activities →
          </span>
        </Link>
        <Link
          className="group rounded-2xl border border-border bg-card p-6 transition hover:border-primary/40"
          href="/admin/resume"
        >
          <p className="text-sm font-medium text-primary">Private files</p>
          <h2 className="mt-2 text-xl font-semibold">Resume versions</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Upload private PDF versions, publish them, and choose the active resume.
          </p>
          <span className="mt-5 inline-flex text-sm font-medium group-hover:underline">
            Manage resumes →
          </span>
        </Link>
        <Link
          className="group rounded-2xl border border-border bg-card p-6 transition hover:border-primary/40"
          href="/preview"
        >
          <p className="text-sm font-medium text-primary">Admin only</p>
          <h2 className="mt-2 text-xl font-semibold">Preview content</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Inspect section visibility, ordering, and draft project content
            without making drafts public.
          </p>
          <span className="mt-5 inline-flex text-sm font-medium group-hover:underline">
            Open preview →
          </span>
        </Link>
        <Link
          className="group rounded-2xl border border-border bg-card p-6 transition hover:border-primary/40"
          href="/admin/skills"
        >
          <p className="text-sm font-medium text-primary">Content editor</p>
          <h2 className="mt-2 text-xl font-semibold">Skills & categories</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Organize technical skills, publish visibility changes, and reorder
            categories and skills.
          </p>
          <span className="mt-5 inline-flex text-sm font-medium group-hover:underline">
            Open skills →
          </span>
        </Link>
        <Link
          className="group rounded-2xl border border-border bg-card p-6 transition hover:border-primary/40"
          href="/admin/social-links"
        >
          <p className="text-sm font-medium text-primary">Content editor</p>
          <h2 className="mt-2 text-xl font-semibold">Social links</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Maintain external profiles and control their public order and status.
          </p>
          <span className="mt-5 inline-flex text-sm font-medium group-hover:underline">
            Open social links →
          </span>
        </Link>
        <Link
          className="group rounded-2xl border border-border bg-card p-6 transition hover:border-primary/40"
          href="/admin/profile"
        >
          <p className="text-sm font-medium text-primary">Draft configuration</p>
          <h2 className="mt-2 text-xl font-semibold">Profile</h2>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Edit private draft profile content and publish it using the profile
            publishing workflow.
          </p>
          <span className="mt-5 inline-flex text-sm font-medium group-hover:underline">
            Edit profile →
          </span>
        </Link>
      </section>
      <section className="rounded-2xl border border-border bg-card p-6">
        <h2 className="text-base font-semibold">Recent admin activity</h2>
        {overview.recentAudit.length === 0 ? (
          <p className="mt-2 text-sm text-muted-foreground">
            No admin activity has been recorded yet.
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-border">
            {overview.recentAudit.map((entry) => (
              <li className="py-3 first:pt-0 last:pb-0" key={entry.id}>
                <p className="text-sm font-medium">{entry.summary}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {entry.entity_type.replaceAll("_", " ")} ·{" "}
                  {new Intl.DateTimeFormat("en", {
                    dateStyle: "medium",
                    timeStyle: "short",
                  }).format(new Date(entry.created_at))}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
