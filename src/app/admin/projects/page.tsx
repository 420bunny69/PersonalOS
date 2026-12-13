import Link from "next/link";
import type { Metadata } from "next";
import { ProjectListActions } from "@/components/admin/projects/project-list-actions";
import { getAdminProjects } from "@/lib/db/admin-projects";

export const metadata: Metadata = {
  title: "Projects | PersonalOS Admin",
};

export default async function AdminProjectsPage() {
  const projects = await getAdminProjects();

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-primary">Content</p>
          <h1 className="mt-2 text-3xl font-semibold tracking-tight">Projects</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Manage project details, images, visibility, and display order.
          </p>
        </div>
        <Link
          className="inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
          href="/admin/projects/new"
        >
          Add project
        </Link>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          ["All projects", projects.length],
          ["Published", projects.filter(({ status }) => status === "published").length],
          ["Drafts", projects.filter(({ status }) => status === "draft").length],
        ].map(([label, count]) => (
          <div
            className="rounded-2xl border border-border bg-card px-5 py-4"
            key={label}
          >
            <p className="text-sm text-muted-foreground">{label}</p>
            <p className="mt-1 text-2xl font-semibold">{count}</p>
          </div>
        ))}
      </div>

      {projects.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border bg-card px-6 py-12 text-center">
          <h2 className="text-lg font-semibold">No projects yet</h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
            Add your first project, include images, and publish it when it is
            ready.
          </p>
          <Link
            className="mt-5 inline-flex min-h-10 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground"
            href="/admin/projects/new"
          >
            Create a project
          </Link>
        </div>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
          {projects.map((project) => (
            <li
              className="flex min-w-0 flex-col gap-4 p-5 sm:p-6"
              key={project.id}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="truncate text-base font-semibold">
                      {project.title}
                    </h2>
                    <span
                      className={`rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize ${
                        project.status === "published"
                          ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                          : "bg-muted text-muted-foreground"
                      }`}
                    >
                      {project.status}
                    </span>
                    {project.is_featured && (
                      <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-semibold text-primary">
                        Featured
                      </span>
                    )}
                  </div>
                  <p className="mt-1 truncate text-sm text-muted-foreground">
                    /projects/{project.slug} · {project.category}
                  </p>
                  <p className="mt-3 line-clamp-2 max-w-3xl text-sm leading-6 text-muted-foreground">
                    {project.summary}
                  </p>
                </div>
              </div>
              <ProjectListActions
                id={project.id}
                slug={project.slug}
                status={project.status}
              />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
