import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import {
  getPublishedProject,
  getPublishedSiteMetadataImages,
  getPublishedSiteSettings,
  getPublishedTheme,
} from "@/lib/db/portfolio";
import { safeExternalUrl } from "@/lib/security/external-url";
import { getThemeStyle } from "@/lib/sections/theme";

type ProjectPageProps = { params: Promise<{ slug: string }> };

export async function generateMetadata({
  params,
}: ProjectPageProps): Promise<Metadata> {
  const { slug } = await params;
  const [detail, settings, images] = await Promise.all([
    getPublishedProject(slug),
    getPublishedSiteSettings(),
    getPublishedSiteMetadataImages(),
  ]);
  if (!detail) {
    return {
      title: "Project not found",
      description: "This published project could not be found.",
    };
  }

  const seo =
    typeof settings?.seo_metadata === "object" &&
    settings.seo_metadata !== null &&
    !Array.isArray(settings.seo_metadata)
      ? settings.seo_metadata
      : {};
  const keywords = Array.isArray(seo.keywords)
    ? seo.keywords.filter(
        (keyword): keyword is string => typeof keyword === "string"
      )
    : undefined;
  const socialImage = detail.cover?.publicUrl ?? images.socialImageUrl;
  const socialImages = socialImage ? [socialImage] : undefined;

  return {
    title: detail.project.title,
    description: detail.project.summary,
    ...(keywords ? { keywords } : {}),
    ...(images.faviconUrl ? { icons: { icon: images.faviconUrl } } : {}),
    robots: { index: seo.no_index !== true, follow: true },
    openGraph: {
      title: detail.project.title,
      description: detail.project.summary,
      type: "article",
      ...(socialImages ? { images: socialImages } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: detail.project.title,
      description: detail.project.summary,
      ...(socialImages ? { images: socialImages } : {}),
    },
  };
}

function ProjectLoading() {
  return (
    <main
      aria-label="Loading project"
      className="mx-auto min-h-[70vh] w-full max-w-5xl animate-pulse px-5 py-12 sm:px-8 lg:py-20"
      role="status"
    >
      <div className="h-4 w-32 rounded bg-muted" />
      <div className="mt-6 h-12 max-w-2xl rounded bg-muted" />
      <div className="mt-4 h-6 max-w-xl rounded bg-muted" />
      <div className="mt-10 aspect-[16/8] rounded-3xl bg-muted" />
      <span className="sr-only">Loading published project…</span>
    </main>
  );
}

function ProjectSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="border-t border-border py-8">
      <h2 className="text-xl font-semibold tracking-tight text-foreground">
        {title}
      </h2>
      <div className="mt-3 text-sm leading-7 text-muted-foreground">
        {children}
      </div>
    </section>
  );
}

async function PublishedProject({ params }: ProjectPageProps) {
  const { slug } = await params;
  const [detail, theme] = await Promise.all([
    getPublishedProject(slug),
    getPublishedTheme(),
  ]);
  if (!detail) notFound();

  const { project } = detail;
  const themeMode =
    theme?.default_mode === "light" || theme?.default_mode === "dark"
      ? theme.default_mode
      : "system";
  const githubUrl = safeExternalUrl(project.github_url);
  const liveUrl = safeExternalUrl(project.live_url);
  const gallery = detail.gallery.filter((item) => item.media);

  return (
    <main
      className={`portfolio-theme ${themeMode === "dark" ? "dark " : ""}min-h-screen bg-background text-foreground`}
      data-theme-mode={themeMode}
      style={getThemeStyle(theme)}
    >
      <div className="mx-auto w-full max-w-5xl px-5 pb-16 pt-8 sm:px-8 lg:pb-24 lg:pt-12">
        <Link
          className="inline-flex items-center gap-2 text-sm font-medium text-muted-foreground transition hover:text-foreground"
          href="/#projects"
        >
          <span aria-hidden="true">←</span> All projects
        </Link>
        <header className="pb-9 pt-10 sm:pt-14">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-primary">
            {project.category}
          </p>
          <h1 className="mt-4 text-4xl font-semibold leading-tight tracking-[-0.04em] sm:text-5xl lg:text-6xl">
            {project.title}
          </h1>
          <p className="mt-5 max-w-3xl text-lg leading-8 text-muted-foreground">
            {project.summary}
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            {githubUrl && (
              <a
                className="inline-flex min-h-11 items-center justify-center rounded-full border border-border px-5 text-sm font-semibold transition hover:bg-muted"
                href={githubUrl}
                rel="noreferrer"
                target="_blank"
              >
                View source
              </a>
            )}
            {liveUrl && (
              <a
                className="inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:opacity-90"
                href={liveUrl}
                rel="noreferrer"
                target="_blank"
              >
                Live project
              </a>
            )}
          </div>
          {project.technologies.length > 0 && (
            <ul className="mt-7 flex flex-wrap gap-2" aria-label="Technologies">
              {project.technologies.map((technology) => (
                <li
                  className="rounded-full bg-muted px-3 py-1.5 text-xs font-medium text-muted-foreground"
                  key={technology}
                >
                  {technology}
                </li>
              ))}
            </ul>
          )}
        </header>

        {detail.cover && (
          <figure className="relative mb-8 aspect-[16/8] overflow-hidden rounded-3xl border border-border bg-muted">
            <Image
              alt={detail.cover.alt_text || project.title}
              className="object-cover"
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 1024px"
              src={detail.cover.publicUrl}
              unoptimized
            />
          </figure>
        )}

        <div className="grid gap-0">
          {project.description && (
            <ProjectSection title="Overview">
              <p className="whitespace-pre-line">{project.description}</p>
            </ProjectSection>
          )}
          {project.objectives && (
            <ProjectSection title="Objectives">
              <p className="whitespace-pre-line">{project.objectives}</p>
            </ProjectSection>
          )}
          {project.features.length > 0 && (
            <ProjectSection title="Key features">
              <ul className="grid gap-2 sm:grid-cols-2">
                {project.features.map((feature) => (
                  <li className="flex gap-2" key={feature}>
                    <span className="text-primary" aria-hidden="true">
                      +
                    </span>
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </ProjectSection>
          )}
          {project.challenges && (
            <ProjectSection title="Challenges">
              <p className="whitespace-pre-line">{project.challenges}</p>
            </ProjectSection>
          )}
          {project.outcomes && (
            <ProjectSection title="Outcomes">
              <p className="whitespace-pre-line">{project.outcomes}</p>
            </ProjectSection>
          )}
          {gallery.length > 0 && (
            <ProjectSection title="Project gallery">
              <div className="grid gap-4 sm:grid-cols-2">
                {gallery.map(({ id, caption, alt_text, media }) =>
                  media ? (
                    <figure
                      className="overflow-hidden rounded-2xl border border-border bg-card"
                      key={id}
                    >
                      <div className="relative aspect-[4/3] bg-muted">
                        <Image
                          alt={alt_text || media.alt_text || caption || project.title}
                          className="object-cover"
                          fill
                          sizes="(max-width: 640px) 100vw, 50vw"
                          src={media.publicUrl}
                          unoptimized
                        />
                      </div>
                      {caption && (
                        <figcaption className="px-4 py-3 text-xs text-muted-foreground">
                          {caption}
                        </figcaption>
                      )}
                    </figure>
                  ) : null
                )}
              </div>
            </ProjectSection>
          )}
        </div>
      </div>
    </main>
  );
}

export default function ProjectPage({ params }: ProjectPageProps) {
  return (
    <Suspense fallback={<ProjectLoading />}>
      <PublishedProject params={params} />
    </Suspense>
  );
}
