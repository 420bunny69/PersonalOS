import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getAdminProjectWithImages, getAdminProjects } from "@/lib/db/admin-projects";

export default async function ProjectPreviewPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const projects = await getAdminProjects();
  const project = projects.find((item) => item.slug === slug);
  if (!project) notFound();

  const result = await getAdminProjectWithImages(project.id);
  if (!result) notFound();
  const { images } = result;

  return (
    <main className="mx-auto max-w-5xl space-y-8 px-4 py-10 sm:px-6 sm:py-14">
      <div>
        <Link
          className="text-sm text-muted-foreground transition hover:text-foreground"
          href="/preview"
        >
          ← All preview content
        </Link>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
            {project.title}
          </h1>
          <span className="rounded-full bg-amber-500/10 px-3 py-1 text-xs font-semibold capitalize text-amber-700 dark:text-amber-300">
            {project.status}
          </span>
        </div>
        <p className="mt-3 max-w-3xl text-lg leading-8 text-muted-foreground">
          {project.summary}
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {project.technologies.map((technology) => (
            <span
              className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground"
              key={technology}
            >
              {technology}
            </span>
          ))}
        </div>
      </div>

      {images.length > 0 && (
        <section aria-label="Project images" className="grid gap-4 sm:grid-cols-2">
          {images.map((image) => (
            <figure
              className="overflow-hidden rounded-2xl border border-border bg-card"
              key={image.id}
            >
              <div className="relative aspect-[16/10] bg-muted">
                <Image
                  alt={image.altText || image.fileName}
                  className="object-cover"
                  fill
                  sizes="(max-width: 640px) 100vw, 50vw"
                  src={image.url}
                  unoptimized
                />
              </div>
              {image.isCover && (
                <figcaption className="p-3 text-xs font-medium text-muted-foreground">
                  Cover image
                </figcaption>
              )}
            </figure>
          ))}
        </section>
      )}

      <article className="prose prose-neutral max-w-none dark:prose-invert">
        <p className="whitespace-pre-wrap">{project.description}</p>
        {project.features.length > 0 && (
          <>
            <h2>Features</h2>
            <ul>
              {project.features.map((feature) => (
                <li key={feature}>{feature}</li>
              ))}
            </ul>
          </>
        )}
        {project.objectives && (
          <>
            <h2>Objectives</h2>
            <p className="whitespace-pre-wrap">{project.objectives}</p>
          </>
        )}
        {project.challenges && (
          <>
            <h2>Challenges</h2>
            <p className="whitespace-pre-wrap">{project.challenges}</p>
          </>
        )}
        {project.outcomes && (
          <>
            <h2>Outcomes</h2>
            <p className="whitespace-pre-wrap">{project.outcomes}</p>
          </>
        )}
      </article>
    </main>
  );
}
