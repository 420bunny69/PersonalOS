import { requireAdmin } from "@/lib/auth/require-admin";
import { createClient } from "@/lib/supabase/server";
import { getProfilePreview } from "@/lib/db/admin-content";
import { getThemeStyle } from "@/lib/sections/theme";
import Link from "next/link";

export default async function PreviewPage() {
  await requireAdmin();
  const supabase = await createClient();
  const [
    { data: sections, error: sectionsError },
    { data: projects, error: projectsError },
    { data: theme, error: themeError },
    { data: settings, error: settingsError },
    profilePreview,
  ] = await Promise.all([
    supabase
      .from("site_sections")
      .select("*")
      .eq("stage", "draft")
      .order("display_order", { ascending: true }),
    supabase
      .from("projects")
      .select("id, slug, title, summary, status, display_order")
      .order("display_order", { ascending: true }),
    supabase
      .from("themes")
      .select("*")
      .eq("slug", "default")
      .eq("stage", "draft")
      .maybeSingle(),
    supabase
      .from("site_settings")
      .select("*")
      .eq("stage", "draft")
      .maybeSingle(),
    getProfilePreview(),
  ]);

  if (sectionsError || projectsError || themeError || settingsError) {
    console.error("[preview] Could not load draft configuration", {
      sectionsCode: sectionsError?.code,
      projectsCode: projectsError?.code,
      themeCode: themeError?.code,
      settingsCode: settingsError?.code,
    });
    throw new Error("Preview content could not be loaded. Refresh and try again.");
  }

  const themeMode =
    theme?.default_mode === "light" || theme?.default_mode === "dark"
      ? theme.default_mode
      : "system";

  return (
    <main
      className={`portfolio-theme ${themeMode === "dark" ? "dark " : ""}mx-auto min-h-screen max-w-6xl space-y-10 bg-background px-4 py-10 text-foreground sm:px-6 sm:py-12`}
      data-theme-mode={themeMode}
      style={getThemeStyle(theme)}
    >
      <div>
        <p className="text-sm font-medium text-primary">Private view</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">
          {settings?.site_title || "Draft preview"}
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-6 text-muted-foreground">
          {settings?.site_description ||
            "This admin-only view includes draft records and configuration. It does not change what public visitors can see."}
        </p>
      </div>

      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-semibold">Profile</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Draft values are isolated until the profile is published.
          </p>
        </div>
        {profilePreview.draft ? (
          <article className="rounded-2xl border border-border bg-card p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-semibold">
                  {profilePreview.draft.full_name}
                </h3>
                <p className="mt-1 text-sm text-muted-foreground">
                  {profilePreview.draft.headline}
                </p>
              </div>
              <span className="rounded-full bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300">
                Draft
              </span>
            </div>
            <p className="mt-4 whitespace-pre-wrap text-sm leading-6">
              {profilePreview.draft.short_bio}
            </p>
            {profilePreview.draft.about_markdown && (
              <p className="mt-3 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
                {profilePreview.draft.about_markdown}
              </p>
            )}
            <p className="mt-4 text-xs text-muted-foreground">
              Published version:{" "}
              {profilePreview.published
                ? `${profilePreview.published.full_name} — ${profilePreview.published.headline}`
                : "not published"}
            </p>
            <Link
              className="mt-4 inline-flex text-sm font-medium text-primary underline-offset-4 hover:underline"
              href="/admin/profile"
            >
              Edit draft profile
            </Link>
          </article>
        ) : (
          <p className="rounded-2xl border border-dashed border-border p-6 text-sm text-muted-foreground">
            No draft profile exists.
          </p>
        )}
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-semibold">Homepage sections</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Draft titles, descriptions, visibility, order, and configuration.
          </p>
        </div>
        <nav aria-label="Draft section preview navigation">
          <ul className="flex flex-wrap gap-3 text-sm">
            {(sections ?? [])
              .filter(
                (section) =>
                  section.is_enabled && section.section_key !== "hero"
              )
              .map((section) => (
                <li key={section.id}>
                  <a
                    className="text-primary underline-offset-4 hover:underline"
                    href={`#${encodeURIComponent(section.section_key)}`}
                  >
                    {section.title}
                  </a>
                </li>
              ))}
          </ul>
        </nav>
        {(sections ?? []).length === 0 ? (
          <p className="rounded-2xl border border-dashed border-border p-6 text-sm text-muted-foreground">
            There are no section records to preview.
          </p>
        ) : (
          <ul className="grid gap-4 md:grid-cols-2">
            {sections?.map((section) => (
              <li
                className="min-w-0 overflow-hidden rounded-2xl border border-border bg-card"
                id={section.section_key}
                key={section.id}
              >
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border p-4">
                  <div>
                    <h3 className="font-semibold">{section.title}</h3>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {section.section_key} · order {section.display_order}
                    </p>
                  </div>
                  <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium capitalize text-muted-foreground">
                    {section.is_enabled ? "Visible" : "Hidden"}
                  </span>
                </div>
                <p className="px-4 pt-4 text-sm text-muted-foreground">
                  {section.description || "No description."}
                </p>
                <pre className="max-h-80 overflow-auto whitespace-pre-wrap wrap-break-word p-4 text-xs leading-5 text-muted-foreground">
                  {JSON.stringify(section.config, null, 2)}
                </pre>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-semibold">Projects</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Draft and published project previews.
          </p>
        </div>
        {(projects ?? []).length === 0 ? (
          <p className="rounded-2xl border border-dashed border-border p-6 text-sm text-muted-foreground">
            No projects have been created.
          </p>
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card">
            {projects?.map((project) => (
              <li
                className="flex flex-wrap items-center justify-between gap-4 p-5"
                key={project.id}
              >
                <div className="min-w-0">
                  <h3 className="truncate font-semibold">{project.title}</h3>
                  <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
                    {project.summary}
                  </p>
                </div>
                <Link
                  className="inline-flex min-h-10 shrink-0 items-center rounded-full border border-border px-4 text-sm font-medium transition hover:bg-muted"
                  href={`/preview/projects/${encodeURIComponent(project.slug)}`}
                >
                  Preview project
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
