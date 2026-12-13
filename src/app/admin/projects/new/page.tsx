import Link from "next/link";
import { ProjectForm } from "@/components/admin/projects/project-form";

export default function NewProjectPage() {
  return (
    <div className="space-y-7">
      <div>
        <Link
          className="text-sm text-muted-foreground transition hover:text-foreground"
          href="/admin/projects"
        >
          ← All projects
        </Link>
        <h1 className="mt-4 text-3xl font-semibold tracking-tight">
          Add project
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          New projects begin as drafts and are only public after publishing.
        </p>
      </div>
      <ProjectForm images={[]} />
    </div>
  );
}
