import Link from "next/link";
import { requireAdmin } from "@/lib/auth/require-admin";
import { getAdminProjects } from "@/lib/db/admin-projects";

export default async function AdminDashboardPage() {
  const { admin } = await requireAdmin();
  const projects = await getAdminProjects();
  const publishedCount = projects.filter(
    ({ status }) => status === "published"
  ).length;
  const draftCount = projects.filter(({ status }) => status === "draft").length;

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
      <section aria-label="Project overview" className="grid gap-4 sm:grid-cols-3">
        {[
          ["Total projects", projects.length],
          ["Published", publishedCount],
          ["Drafts", draftCount],
        ].map(([label, count]) => (
          <div
            className="rounded-2xl border border-border bg-card p-5"
            key={label}
          >
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="mt-2 text-3xl font-semibold">{count}</p>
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
        <h2 className="text-base font-semibold">Other content</h2>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          Education, experience, achievements, currently exploring, and resume
          management are planned for later Phase 4 slices.
        </p>
      </section>
    </div>
  );
}
