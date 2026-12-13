"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
  deleteProject,
  publishProject,
  reorderProject,
  unpublishProject,
  type ProjectActionResult,
} from "@/app/admin/projects/actions";

export function ProjectListActions({
  id,
  slug,
  status,
}: {
  id: string;
  slug: string;
  status: string;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState("");

  function run<T>(
    action: () => Promise<ProjectActionResult<T>>,
    success: string
  ) {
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
        setMessage("The project action could not be completed. Refresh and try again.");
      }
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Link
        className="inline-flex min-h-9 items-center rounded-full border border-border px-3 text-xs font-medium transition hover:bg-muted"
        href={`/admin/projects/${id}`}
      >
        Edit
      </Link>
      {status === "published" ? (
        <button
          className="inline-flex min-h-9 items-center rounded-full border border-border px-3 text-xs font-medium transition hover:bg-muted disabled:opacity-50"
          disabled={isPending}
          onClick={() =>
            run(() => unpublishProject(id), "Project moved to drafts.")
          }
          type="button"
        >
          Unpublish
        </button>
      ) : (
        <button
          className="inline-flex min-h-9 items-center rounded-full bg-primary px-3 text-xs font-medium text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
          disabled={isPending}
          onClick={() =>
            run(() => publishProject(id), "Project published.")
          }
          type="button"
        >
          Publish
        </button>
      )}
      <button
        aria-label={`Move ${slug} up`}
        className="inline-flex size-9 items-center justify-center rounded-full border border-border text-sm transition hover:bg-muted disabled:opacity-40"
        disabled={isPending}
        onClick={() => run(() => reorderProject(id, "up"), "Project order updated.")}
        type="button"
      >
        ↑
      </button>
      <button
        aria-label={`Move ${slug} down`}
        className="inline-flex size-9 items-center justify-center rounded-full border border-border text-sm transition hover:bg-muted disabled:opacity-40"
        disabled={isPending}
        onClick={() =>
          run(() => reorderProject(id, "down"), "Project order updated.")
        }
        type="button"
      >
        ↓
      </button>
      <Link
        className="inline-flex min-h-9 items-center rounded-full border border-border px-3 text-xs font-medium transition hover:bg-muted"
        href={`/preview/projects/${encodeURIComponent(slug)}`}
      >
        Preview
      </Link>
      <button
        className="inline-flex min-h-9 items-center rounded-full border border-destructive/30 px-3 text-xs font-medium text-destructive transition hover:bg-destructive/10 disabled:opacity-50"
        disabled={isPending}
        onClick={() => {
          if (!window.confirm("Delete this project and its unused images?")) {
            return;
          }
          run(() => deleteProject(id), "Project deleted.");
        }}
        type="button"
      >
        Delete
      </button>
      {message && (
        <span aria-live="polite" className="basis-full text-xs text-muted-foreground" role="status">
          {message}
        </span>
      )}
    </div>
  );
}
