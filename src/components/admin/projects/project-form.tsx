"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type FormEvent } from "react";
import {
  deleteProject,
  registerProjectMedia,
  removeProjectMedia,
  reorderProjectMedia,
  saveProject,
  setProjectCover,
} from "@/app/admin/projects/actions";
import type { ProjectActionResult } from "@/app/admin/projects/actions";
import { projectSchema } from "@/lib/validation/project";
import { createClient } from "@/lib/supabase/browser";
import {
  MAX_UPLOAD_SIZE_BYTES,
  validateUploadFile,
} from "@/lib/security/upload";

export interface AdminProjectImage {
  id: string;
  url: string;
  altText: string | null;
  fileName: string;
  isCover: boolean;
  displayOrder: number;
}

export interface ProjectFormData {
  id: string;
  slug: string;
  title: string;
  summary: string;
  description: string;
  objectives: string | null;
  challenges: string | null;
  outcomes: string | null;
  features: string[];
  technologies: string[];
  category: string;
  github_url: string | null;
  live_url: string | null;
  is_featured: boolean;
  status: string;
  cover_media_id: string | null;
}

const fieldClassName =
  "mt-2 block w-full min-w-0 rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-primary/15";

function getFieldValue(form: FormData, key: string): string {
  const value = form.get(key);
  return typeof value === "string" ? value : "";
}

function fieldError(
  fieldErrors: Record<string, string[] | undefined>,
  field: string
) {
  const message = fieldErrors[field]?.[0];
  return message ? (
    <span className="mt-1 block text-xs text-destructive">{message}</span>
  ) : null;
}

export function ProjectForm({
  initialProject,
  images,
}: {
  initialProject?: ProjectFormData;
  images: AdminProjectImage[];
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const [fieldErrors, setFieldErrors] = useState<
    Record<string, string[] | undefined>
  >({});
  const [selectedFiles, setSelectedFiles] = useState<File[]>([]);
  const [coverUploadIndex, setCoverUploadIndex] = useState<number | null>(
    initialProject?.cover_media_id || images.length > 0 ? null : 0
  );
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleDeleteProject() {
    if (!initialProject) return;
    setMessage("");
    startTransition(async () => {
      try {
        const result = await deleteProject(initialProject.id);
        if (!result.success) {
          setMessage(result.error);
          return;
        }
        router.push("/admin/projects");
        router.refresh();
      } catch {
        setMessage("The project could not be deleted. Refresh and try again.");
      }
    });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setFieldErrors({});

    const formData = new FormData(event.currentTarget);
    const candidate = {
      slug: getFieldValue(formData, "slug"),
      title: getFieldValue(formData, "title"),
      summary: getFieldValue(formData, "summary"),
      description: getFieldValue(formData, "description"),
      objectives: getFieldValue(formData, "objectives"),
      challenges: getFieldValue(formData, "challenges"),
      outcomes: getFieldValue(formData, "outcomes"),
      features: getFieldValue(formData, "features"),
      technologies: getFieldValue(formData, "technologies"),
      category: getFieldValue(formData, "category"),
      github_url: getFieldValue(formData, "github_url"),
      live_url: getFieldValue(formData, "live_url"),
      is_featured: formData.get("is_featured") === "on",
    };
    const parsed = projectSchema.safeParse(candidate);
    if (!parsed.success) {
      setFieldErrors(parsed.error.flatten().fieldErrors);
      setMessage("Check the highlighted fields before saving.");
      return;
    }

    for (const file of selectedFiles) {
      const validation = validateUploadFile(file);
      if (!validation.valid || !file.type.startsWith("image/")) {
        setMessage(
          validation.error || `"${file.name}" is not an allowed project image.`
        );
        return;
      }
    }

    setIsUploading(true);
    try {
      const saved = await saveProject(initialProject?.id ?? null, parsed.data);
      if (!saved.success) {
        if (saved.fieldErrors) setFieldErrors(saved.fieldErrors);
        setMessage(saved.error);
        return;
      }
      const warnings = saved.warning ? [saved.warning] : [];
      const projectId = saved.data.id;

      for (let index = 0; index < selectedFiles.length; index += 1) {
        const file = selectedFiles[index];
        const safeName = file.name
          .normalize("NFKD")
          .replace(/[^a-zA-Z0-9._-]/g, "-")
          .replace(/-+/g, "-")
          .slice(0, 100);
        const storagePath = `projects/${projectId}/${crypto.randomUUID()}-${safeName}`;
        const client = createClient();
        const { error: uploadError } = await client.storage
          .from("portfolio-private")
          .upload(storagePath, file, {
            contentType: file.type,
            upsert: false,
          });
        if (uploadError) {
          const { error: cleanupError } = await client.storage
            .from("portfolio-private")
            .remove([storagePath]);
          setMessage(
            cleanupError
              ? `The project is saved, but "${file.name}" could not be uploaded or cleaned up. Any earlier images remain attached.`
              : `The project is saved, but "${file.name}" could not be uploaded. Any earlier images remain attached. Check your connection and try again.`
          );
          return;
        }

        let registered: Awaited<ReturnType<typeof registerProjectMedia>>;
        try {
          registered = await registerProjectMedia({
            projectId,
            storagePath,
            fileName: file.name,
            mimeType: file.type,
            sizeBytes: file.size,
            isCover: coverUploadIndex === index,
            altText: "",
          });
        } catch {
          const { error: cleanupError } = await client.storage
            .from("portfolio-private")
            .remove([storagePath]);
          setMessage(
            cleanupError
              ? `The project is saved, but image registration failed and the uploaded file also needs cleanup.`
              : `The project is saved, but image registration failed. Any earlier images remain attached.`
          );
          return;
        }
        if (!registered.success) {
          let cleanupMessage = "";
          if (registered.safeToDeleteUpload) {
            const { error: cleanupError } = await client.storage
              .from("portfolio-private")
              .remove([storagePath]);
            if (cleanupError) {
              cleanupMessage = " The uploaded file also needs cleanup.";
            }
          } else {
            cleanupMessage =
              " The server could not confirm the upload is unused, so it was left in place for safety.";
          }
          setMessage(
            `The project is saved. ${registered.error}${cleanupMessage} Any earlier images remain attached.`
          );
          return;
        }
        if (registered.warning) warnings.push(registered.warning);
      }

      setSelectedFiles([]);
      if (fileInputRef.current) fileInputRef.current.value = "";
      const successMessage =
        selectedFiles.length > 0
          ? "Project saved and images attached."
          : "Project saved.";
      setMessage(
        warnings.length > 0
          ? `${successMessage} ${warnings.join(" ")}`
          : successMessage
      );
      if (!initialProject) {
        router.replace(`/admin/projects/${projectId}`);
      }
      router.refresh();
    } catch {
      console.error("[admin/projects] Unexpected project form failure");
      setMessage("The project could not be saved. Refresh and try again.");
    } finally {
      setIsUploading(false);
    }
  }

  function runMediaAction(
    action: () => Promise<ProjectActionResult>,
    successMessage: string
  ) {
    setMessage("");
    startTransition(async () => {
      try {
        const result = await action();
        if (!result.success) {
          setMessage(result.error);
          return;
        }
        setMessage(result.warning || successMessage);
        router.refresh();
      } catch {
        setMessage("The image could not be changed. Refresh and try again.");
      }
    });
  }

  const disabled = isPending || isUploading;

  return (
    <div className="space-y-8">
      {message && (
        <p
          aria-live="polite"
          className="rounded-xl border border-border bg-muted/60 px-4 py-3 text-sm text-foreground"
          role="status"
        >
          {message}
        </p>
      )}
      <form className="space-y-8" onSubmit={handleSubmit}>
        <section className="rounded-2xl border border-border bg-card p-5 sm:p-7">
          <h2 className="text-lg font-semibold">Project details</h2>
          <div className="mt-6 grid gap-5 md:grid-cols-2">
            <label className="text-sm font-medium" htmlFor="project-title">
              Title
              <input
                className={fieldClassName}
                defaultValue={initialProject?.title}
                id="project-title"
                maxLength={160}
                name="title"
                required
              />
              {fieldError(fieldErrors, "title")}
            </label>
            <label className="text-sm font-medium" htmlFor="project-slug">
              URL slug
              <input
                className={fieldClassName}
                defaultValue={initialProject?.slug}
                id="project-slug"
                maxLength={80}
                name="slug"
                pattern="[a-z0-9]+(?:-[a-z0-9]+)*"
                required
              />
              {fieldError(fieldErrors, "slug")}
            </label>
            <label
              className="text-sm font-medium md:col-span-2"
              htmlFor="project-summary"
            >
              Summary
              <textarea
                className={fieldClassName}
                defaultValue={initialProject?.summary}
                id="project-summary"
                maxLength={500}
                name="summary"
                required
                rows={2}
              />
              {fieldError(fieldErrors, "summary")}
            </label>
            <label className="text-sm font-medium" htmlFor="project-category">
              Category
              <input
                className={fieldClassName}
                defaultValue={initialProject?.category || "Full Stack"}
                id="project-category"
                maxLength={80}
                name="category"
                required
              />
              {fieldError(fieldErrors, "category")}
            </label>
            <label className="text-sm font-medium" htmlFor="project-technologies">
              Technologies
              <input
                className={fieldClassName}
                defaultValue={initialProject?.technologies.join(", ")}
                id="project-technologies"
                name="technologies"
                placeholder="Next.js, TypeScript, PostgreSQL"
              />
              {fieldError(fieldErrors, "technologies")}
            </label>
            <label
              className="text-sm font-medium md:col-span-2"
              htmlFor="project-description"
            >
              Description
              <textarea
                className={fieldClassName}
                defaultValue={initialProject?.description}
                id="project-description"
                maxLength={10_000}
                name="description"
                rows={5}
              />
              {fieldError(fieldErrors, "description")}
            </label>
            <label
              className="text-sm font-medium md:col-span-2"
              htmlFor="project-features"
            >
              Features (one per line)
              <textarea
                className={fieldClassName}
                defaultValue={initialProject?.features.join("\n")}
                id="project-features"
                name="features"
                rows={3}
              />
              {fieldError(fieldErrors, "features")}
            </label>
            {(
              [
                ["objectives", "Objectives"],
                ["challenges", "Challenges"],
                ["outcomes", "Outcomes"],
              ] as const
            ).map(([name, label]) => (
              <label className="text-sm font-medium" htmlFor={`project-${name}`} key={name}>
                {label}
                <textarea
                  className={fieldClassName}
                  defaultValue={initialProject?.[name] ?? ""}
                  id={`project-${name}`}
                  maxLength={5_000}
                  name={name}
                  rows={3}
                />
                {fieldError(fieldErrors, name)}
              </label>
            ))}
            <label className="text-sm font-medium" htmlFor="project-github">
              GitHub URL
              <input
                className={fieldClassName}
                defaultValue={initialProject?.github_url ?? ""}
                id="project-github"
                name="github_url"
                type="url"
              />
              {fieldError(fieldErrors, "github_url")}
            </label>
            <label className="text-sm font-medium" htmlFor="project-live-url">
              Live URL
              <input
                className={fieldClassName}
                defaultValue={initialProject?.live_url ?? ""}
                id="project-live-url"
                name="live_url"
                type="url"
              />
              {fieldError(fieldErrors, "live_url")}
            </label>
            <label className="flex items-center gap-3 text-sm font-medium md:col-span-2">
              <input
                defaultChecked={initialProject?.is_featured ?? false}
                name="is_featured"
                type="checkbox"
              />
              Feature this project on the homepage
            </label>
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-card p-5 sm:p-7">
          <div>
            <h2 className="text-lg font-semibold">Project images</h2>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              JPEG, PNG, or WebP up to{" "}
              {Math.round(MAX_UPLOAD_SIZE_BYTES / 1024 / 1024)} MB. New images
              stay private until the project is published.
            </p>
          </div>
          {images.length > 0 && (
            <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {images.map((image, index) => (
                <figure
                  className="overflow-hidden rounded-xl border border-border"
                  key={image.id}
                >
                  <div className="relative aspect-[4/3] bg-muted">
                    <Image
                      alt={image.altText || image.fileName}
                      className="object-cover"
                      fill
                      sizes="(max-width: 640px) 100vw, 33vw"
                      src={image.url}
                      unoptimized
                    />
                  </div>
                  <figcaption className="space-y-3 p-3">
                    <p className="truncate text-xs text-muted-foreground">
                      {image.fileName}
                    </p>
                    <p className="text-xs font-medium">
                      {image.isCover ? "Cover image" : "Gallery image"}
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {initialProject && (
                        <>
                          <button
                            aria-label={`Move ${image.fileName} up`}
                            className="text-xs font-medium text-primary underline-offset-4 hover:underline disabled:opacity-40"
                            disabled={disabled || index === 0}
                            onClick={() =>
                              runMediaAction(
                                () =>
                                  reorderProjectMedia(
                                    initialProject.id,
                                    image.id,
                                    "up"
                                  ),
                                "Image order updated."
                              )
                            }
                            type="button"
                          >
                            Move up
                          </button>
                          <button
                            aria-label={`Move ${image.fileName} down`}
                            className="text-xs font-medium text-primary underline-offset-4 hover:underline disabled:opacity-40"
                            disabled={disabled || index === images.length - 1}
                            onClick={() =>
                              runMediaAction(
                                () =>
                                  reorderProjectMedia(
                                    initialProject.id,
                                    image.id,
                                    "down"
                                  ),
                                "Image order updated."
                              )
                            }
                            type="button"
                          >
                            Move down
                          </button>
                        </>
                      )}
                      {!image.isCover && initialProject && (
                        <button
                          className="text-xs font-medium text-primary underline-offset-4 hover:underline disabled:opacity-50"
                          disabled={disabled}
                          onClick={() =>
                            runMediaAction(
                              () =>
                                setProjectCover(initialProject.id, image.id),
                              "Cover image updated."
                            )
                          }
                          type="button"
                        >
                          Make cover
                        </button>
                      )}
                      {initialProject && (
                        <button
                          className="text-xs font-medium text-destructive underline-offset-4 hover:underline disabled:opacity-50"
                          disabled={disabled}
                          onClick={() => {
                            if (!window.confirm("Remove this project image?")) {
                              return;
                            }
                            runMediaAction(
                              () =>
                                removeProjectMedia(initialProject.id, image.id),
                              "Image removed."
                            );
                          }}
                          type="button"
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </figcaption>
                </figure>
              ))}
            </div>
          )}
          <label
            className="mt-6 block text-sm font-medium"
            htmlFor="project-images"
          >
            Add images
            <input
              accept="image/jpeg,image/png,image/webp"
              className={`${fieldClassName} file:mr-3 file:rounded-full file:border-0 file:bg-muted file:px-4 file:py-2 file:text-xs file:font-semibold`}
              id="project-images"
              multiple
              onChange={(event) => {
                const files = Array.from(event.currentTarget.files ?? []);
                setSelectedFiles(files);
                setCoverUploadIndex(
                  !initialProject?.cover_media_id && images.length === 0
                    ? 0
                    : null
                );
              }}
              ref={fileInputRef}
              type="file"
            />
          </label>
          {selectedFiles.length > 0 && (
            <fieldset className="mt-4 grid gap-2">
              <legend className="mb-2 text-sm font-medium">
                Choose a cover for these uploads
              </legend>
              {selectedFiles.map((file, index) => (
                <label
                  className="flex min-w-0 items-center gap-3 text-sm text-muted-foreground"
                  key={`${file.name}-${file.lastModified}`}
                >
                  <input
                    checked={coverUploadIndex === index}
                    name="cover-upload"
                    onChange={() => setCoverUploadIndex(index)}
                    type="radio"
                  />
                  <span className="truncate">{file.name}</span>
                  <span className="shrink-0 text-xs">
                    {(file.size / 1024 / 1024).toFixed(2)} MB
                  </span>
                </label>
              ))}
            </fieldset>
          )}
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3">
          {initialProject && (
            <span className="rounded-full bg-muted px-3 py-1.5 text-xs font-medium capitalize text-muted-foreground">
              {initialProject.status}
            </span>
          )}
          <button
            className="inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={disabled}
            type="submit"
          >
            {isUploading ? "Saving project and images…" : "Save project"}
          </button>
        </div>
      </form>

      {initialProject && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-5">
          <div>
            <p className="text-sm font-semibold">Delete project</p>
            <p className="mt-1 text-xs text-muted-foreground">
              Removes this project and any images not used elsewhere.
            </p>
          </div>
          <button
            className="inline-flex min-h-10 items-center justify-center rounded-full border border-destructive/30 px-4 text-sm font-medium text-destructive transition hover:bg-destructive/10 disabled:opacity-50"
            disabled={disabled}
            onClick={() => {
              if (!window.confirm("Delete this project permanently?")) return;
              void handleDeleteProject();
            }}
            type="button"
          >
            Delete project
          </button>
        </div>
      )}
    </div>
  );
}

