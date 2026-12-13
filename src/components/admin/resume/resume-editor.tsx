"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type FormEvent } from "react";
import {
  registerResumeUpload,
  setActiveResume,
  setResumeStatus,
} from "@/app/admin/resume/actions";
import type { AdminResume } from "@/lib/db/admin-resumes";
import { createClient } from "@/lib/supabase/browser";
import {
  validateUploadFile,
} from "@/lib/security/upload";
import {
  resumeMetadataSchema,
  resumeUploadSchema,
} from "@/lib/validation/admin-experience";

type ActionResult<T = undefined> =
  | { success: true; data: T; warning?: string }
  | {
      success: false;
      error: string;
      fieldErrors?: Record<string, string[] | undefined>;
      safeToDeleteUpload?: boolean;
    };

const fieldClassName =
  "mt-2 block w-full min-w-0 rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground outline-none transition focus:border-primary focus:ring-2 focus:ring-primary/15";

function formatBytes(bytes: number): string {
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function ResumeUploadForm() {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const [fieldErrors, setFieldErrors] = useState<
    Record<string, string[] | undefined>
  >({});

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setFieldErrors({});
    const form = event.currentTarget;
    const file = inputRef.current?.files?.[0];
    if (!file) {
      setMessage("Choose a PDF resume first.");
      return;
    }

    const formData = new FormData(form);
    const metadata = resumeMetadataSchema.safeParse({
      title: formData.get("title"),
      version_label: formData.get("version_label"),
    });
    if (!metadata.success) {
      setFieldErrors(metadata.error.flatten().fieldErrors);
      setMessage("Check the highlighted resume details.");
      return;
    }
    const uploadValidation = validateUploadFile(file);
    if (
      !uploadValidation.valid ||
      file.type !== "application/pdf" ||
      !file.name.toLowerCase().endsWith(".pdf")
    ) {
      setMessage(
        uploadValidation.error ||
          "Choose a PDF file no larger than 5 MB."
      );
      return;
    }

    const storagePath = `resumes/${crypto.randomUUID()}/${crypto.randomUUID()}.pdf`;
    const upload = resumeUploadSchema.safeParse({
      ...metadata.data,
      storagePath,
      fileName: file.name,
      mimeType: file.type,
      sizeBytes: file.size,
    });
    if (!upload.success) {
      setFieldErrors(upload.error.flatten().fieldErrors);
      setMessage("The resume details or file are invalid.");
      return;
    }

    const client = createClient();
    startTransition(async () => {
      let uploadFailed = false;
      try {
        const result = await client.storage
          .from("portfolio-private")
          .upload(storagePath, file, {
            contentType: file.type,
            upsert: false,
          });
        uploadFailed = Boolean(result.error);
      } catch {
        uploadFailed = true;
      }
      if (uploadFailed) {
        setMessage("The resume could not be uploaded. Try again.");
        return;
      }

      let result: ActionResult<{ id: string; status: string }>;
      try {
        result = await registerResumeUpload(upload.data);
      } catch {
        setMessage(
          "The registration response was interrupted. Refresh to check whether the resume version was created before retrying."
        );
        return;
      }

      if (!result.success) {
        let cleanupWarning = "";
        if (result.safeToDeleteUpload) {
          const { error: cleanupError } = await client.storage
            .from("portfolio-private")
            .remove([storagePath]);
          if (cleanupError) cleanupWarning = " The unused upload could not be removed.";
        }
        setFieldErrors(result.fieldErrors ?? {});
        setMessage(`${result.error}${cleanupWarning}`);
        return;
      }

      form.reset();
      if (inputRef.current) inputRef.current.value = "";
      setMessage(result.warning || "Resume uploaded as a draft.");
      router.refresh();
    });
  }

  return (
    <form
      className="space-y-5 rounded-2xl border border-border bg-card p-5 sm:p-6"
      onSubmit={handleSubmit}
    >
      <div>
        <h2 className="text-lg font-semibold">Upload a resume version</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          PDF only, up to 5 MB. New versions stay private drafts until published.
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-medium">
          Title
          <input
            className={fieldClassName}
            maxLength={160}
            name="title"
            required
          />
          {fieldErrors.title?.[0] && (
            <span className="mt-1 block text-xs text-destructive">
              {fieldErrors.title[0]}
            </span>
          )}
        </label>
        <label className="block text-sm font-medium">
          Version label
          <input
            className={fieldClassName}
            maxLength={80}
            name="version_label"
            placeholder="v2026.1"
            required
          />
          {fieldErrors.version_label?.[0] && (
            <span className="mt-1 block text-xs text-destructive">
              {fieldErrors.version_label[0]}
            </span>
          )}
        </label>
      </div>
      <label className="block text-sm font-medium">
        PDF file
        <input
          accept="application/pdf,.pdf"
          className="mt-2 block w-full text-sm text-muted-foreground file:mr-3 file:rounded-full file:border-0 file:bg-muted file:px-4 file:py-2 file:text-sm file:font-medium file:text-foreground"
          disabled={isPending}
          ref={inputRef}
          required
          type="file"
        />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <button
          className="inline-flex min-h-10 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
          disabled={isPending}
          type="submit"
        >
          {isPending ? "Uploading..." : "Upload draft"}
        </button>
        {message && (
          <p aria-live="polite" className="text-sm text-muted-foreground" role="status">
            {message}
          </p>
        )}
      </div>
    </form>
  );
}

function ResumeActions({ resume }: { resume: AdminResume }) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState("");

  function run(action: () => Promise<ActionResult>, success: string) {
    setMessage("");
    startTransition(async () => {
      try {
        const result = await action();
        if (!result.success) {
          setMessage(result.error);
          return;
        }
        setMessage(result.warning || success);
        router.refresh();
      } catch {
        setMessage("The resume action could not be completed. Refresh and try again.");
      }
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <a
        className="rounded-full border border-border px-3 py-2 text-xs font-medium hover:bg-muted"
        href={resume.signedUrl}
        rel="noreferrer"
        target="_blank"
      >
        Preview private PDF
      </a>
      {resume.status === "published" ? (
        <button
          className="rounded-full border border-border px-3 py-2 text-xs font-medium hover:bg-muted disabled:opacity-50"
          disabled={isPending}
          onClick={() =>
            run(() => setResumeStatus(resume.id, "draft"), "Moved to drafts.")
          }
          type="button"
        >
          Unpublish
        </button>
      ) : (
        <button
          className="rounded-full bg-primary px-3 py-2 text-xs font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
          disabled={isPending}
          onClick={() =>
            run(
              () => setResumeStatus(resume.id, "published"),
              "Published. Activate it when ready."
            )
          }
          type="button"
        >
          Publish
        </button>
      )}
      {resume.status === "archived" ? (
        <button
          className="rounded-full border border-border px-3 py-2 text-xs font-medium hover:bg-muted disabled:opacity-50"
          disabled={isPending}
          onClick={() =>
            run(() => setResumeStatus(resume.id, "draft"), "Restored as a draft.")
          }
          type="button"
        >
          Restore draft
        </button>
      ) : (
        <button
          className="rounded-full border border-border px-3 py-2 text-xs font-medium hover:bg-muted disabled:opacity-50"
          disabled={isPending}
          onClick={() => {
            if (!window.confirm(`Archive "${resume.title}"?`)) return;
            run(
              () => setResumeStatus(resume.id, "archived"),
              "Resume archived."
            );
          }}
          type="button"
        >
          Archive
        </button>
      )}
      {resume.status === "published" && !resume.is_active && (
        <button
          className="rounded-full border border-border px-3 py-2 text-xs font-medium hover:bg-muted disabled:opacity-50"
          disabled={isPending}
          onClick={() =>
            run(
              () => setActiveResume(resume.id),
              "Resume is now active."
            )
          }
          type="button"
        >
          Make active
        </button>
      )}
      {resume.is_active && (
        <span className="rounded-full bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
          Active
        </span>
      )}
      {message && (
        <p
          aria-live="polite"
          className="basis-full text-sm text-muted-foreground"
          role="status"
        >
          {message}
        </p>
      )}
    </div>
  );
}

export function ResumeEditor({ resumes }: { resumes: AdminResume[] }) {
  return (
    <div className="space-y-8">
      <ResumeUploadForm />
      <section className="space-y-4">
        <header>
          <h2 className="text-xl font-semibold">Resume versions</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Publish a version before making it active. Only the active published
            version can be downloaded publicly.
          </p>
        </header>
        {resumes.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-border px-5 py-8 text-sm text-muted-foreground">
            No resume versions have been uploaded.
          </p>
        ) : (
          <ul className="space-y-3">
            {resumes.map((resume) => (
              <li
                className="space-y-4 rounded-2xl border border-border bg-card p-5"
                key={`${resume.id}-${resume.updated_at}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold">{resume.title}</h3>
                    <p className="mt-1 text-sm text-muted-foreground">
                      {resume.version_label} · {resume.fileName} ·{" "}
                      {formatBytes(resume.fileSizeBytes)}
                    </p>
                  </div>
                  <span className="rounded-full bg-muted px-3 py-1 text-xs font-medium capitalize text-muted-foreground">
                    {resume.status}
                  </span>
                </div>
                <ResumeActions resume={resume} />
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
