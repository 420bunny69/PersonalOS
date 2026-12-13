import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ProjectForm,
  type ProjectFormData,
} from "@/components/admin/projects/project-form";
import { getAdminProjectWithImages } from "@/lib/db/admin-projects";

export default async function EditProjectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const result = await getAdminProjectWithImages(id);
  if (!result) notFound();

  const { project, images } = result;
  const formProject: ProjectFormData = {
    id: project.id,
    slug: project.slug,
    title: project.title,
    summary: project.summary,
    description: project.description,
    objectives: project.objectives,
    challenges: project.challenges,
    outcomes: project.outcomes,
    features: project.features,
    technologies: project.technologies,
    category: project.category,
    github_url: project.github_url,
    live_url: project.live_url,
    is_featured: project.is_featured,
    status: project.status,
    cover_media_id: project.cover_media_id,
  };

  return (
    <div className="space-y-7">
      <div>
        <Link
          className="text-sm text-muted-foreground transition hover:text-foreground"
          href="/admin/projects"
        >
          ← All projects
        </Link>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <h1 className="text-3xl font-semibold tracking-tight">
            Edit project
          </h1>
          <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium capitalize text-muted-foreground">
            {project.status}
          </span>
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          Changes to published projects are saved live.
        </p>
      </div>
      <ProjectForm initialProject={formProject} images={images} />
    </div>
  );
}
