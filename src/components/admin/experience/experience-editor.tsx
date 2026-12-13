"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { ReactNode } from "react";
import {
  deleteContent,
  reorderContent,
  setContentStatus,
} from "@/app/admin/experience/actions";
import { CertificateImageControl } from "@/components/admin/experience/certificate-image-control";
import { ContentForm } from "@/components/admin/experience/content-form";
import type { AdminAchievement } from "@/lib/db/admin-experience";
import type { Tables } from "@/lib/supabase/types";

type ContentTable =
  | "education"
  | "experience"
  | "achievements"
  | "currently_exploring";
type ContentRow = {
  id: string;
  status: string;
  display_order: number;
  updated_at: string;
};
type ActionResult =
  | { success: true; data: undefined; warning?: string }
  | { success: false; error: string };

function ContentRowActions({
  table,
  id,
  title,
  status,
}: {
  table: ContentTable;
  id: string;
  title: string;
  status: string;
}) {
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
        setMessage("The content action could not be completed. Refresh and try again.");
      }
    });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      {status === "published" ? (
        <button
          className="rounded-full border border-border px-3 py-2 text-xs font-medium hover:bg-muted disabled:opacity-50"
          disabled={isPending}
          onClick={() =>
            run(
              () => setContentStatus(table, id, "draft"),
              "Moved to drafts."
            )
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
              () => setContentStatus(table, id, "published"),
              "Published."
            )
          }
          type="button"
        >
          Publish
        </button>
      )}
      {status === "archived" ? (
        <button
          className="rounded-full border border-border px-3 py-2 text-xs font-medium hover:bg-muted disabled:opacity-50"
          disabled={isPending}
          onClick={() =>
            run(() => setContentStatus(table, id, "draft"), "Restored as a draft.")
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
            if (!window.confirm(`Archive "${title}"?`)) return;
            run(
              () => setContentStatus(table, id, "archived"),
              "Archived."
            );
          }}
          type="button"
        >
          Archive
        </button>
      )}
      <button
        aria-label={`Move ${title} up`}
        className="size-9 rounded-full border border-border text-sm hover:bg-muted disabled:opacity-40"
        disabled={isPending}
        onClick={() =>
          run(() => reorderContent(table, id, "up"), "Order updated.")
        }
        type="button"
      >
        ↑
      </button>
      <button
        aria-label={`Move ${title} down`}
        className="size-9 rounded-full border border-border text-sm hover:bg-muted disabled:opacity-40"
        disabled={isPending}
        onClick={() =>
          run(() => reorderContent(table, id, "down"), "Order updated.")
        }
        type="button"
      >
        ↓
      </button>
      <button
        className="rounded-full border border-destructive/30 px-3 py-2 text-xs font-medium text-destructive hover:bg-destructive/10 disabled:opacity-50"
        disabled={isPending}
        onClick={() => {
          if (!window.confirm(`Delete "${title}" permanently?`)) return;
          run(() => deleteContent(table, id), "Deleted.");
        }}
        type="button"
      >
        Delete
      </button>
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

function statusClass(status: string): string {
  return status === "published"
    ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
    : status === "archived"
      ? "bg-destructive/10 text-destructive"
      : "bg-muted text-muted-foreground";
}

function ContentCollection<T extends ContentRow>({
  table,
  title,
  entries,
  getTitle,
  form,
  certificate,
}: {
  table: ContentTable;
  title: string;
  entries: T[];
  getTitle: (entry: T) => string;
  form: (entry: T | null) => ReactNode;
  certificate?: (entry: T) => ReactNode;
}) {
  return (
    <section className="space-y-4">
      <header>
        <h2 className="text-xl font-semibold">{title}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {entries.filter(({ status }) => status === "published").length} published ·{" "}
          {entries.filter(({ status }) => status === "draft").length} drafts ·{" "}
          {entries.length} total
        </p>
      </header>
      <details className="rounded-2xl border border-border bg-card p-5">
        <summary className="cursor-pointer font-medium">Add {title.toLowerCase()}</summary>
        <div className="mt-5 border-t border-border pt-5">{form(null)}</div>
      </details>
      {entries.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-border px-5 py-6 text-sm text-muted-foreground">
          No {title.toLowerCase()} entries yet. Create a draft to get started.
        </p>
      ) : (
        <div className="space-y-3">
          {entries.map((entry) => (
            <details
              className="rounded-2xl border border-border bg-card p-5"
              key={`${entry.id}-${entry.updated_at}`}
            >
              <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-3">
                <span className="font-semibold">{getTitle(entry)}</span>
                <span
                  className={`rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize ${statusClass(entry.status)}`}
                >
                  {entry.status}
                </span>
              </summary>
              <div className="mt-5 space-y-5 border-t border-border pt-5">
                {form(entry)}
                {certificate?.(entry)}
                <ContentRowActions
                  id={entry.id}
                  status={entry.status}
                  table={table}
                  title={getTitle(entry)}
                />
              </div>
            </details>
          ))}
        </div>
      )}
    </section>
  );
}

export function ExperienceEditor({
  education,
  experience,
  achievements,
  currentlyExploring,
}: {
  education: Tables<"education">[];
  experience: Tables<"experience">[];
  achievements: AdminAchievement[];
  currentlyExploring: Tables<"currently_exploring">[];
}) {
  return (
    <div className="space-y-10">
      <ContentCollection
        entries={education}
        form={(entry) => <ContentForm kind="education" initial={entry} />}
        getTitle={(entry) => `${entry.degree} · ${entry.institution}`}
        table="education"
        title="Education"
      />
      <ContentCollection
        entries={experience}
        form={(entry) => <ContentForm kind="experience" initial={entry} />}
        getTitle={(entry) => `${entry.role_title} · ${entry.organization}`}
        table="experience"
        title="Experience"
      />
      <ContentCollection
        entries={achievements}
        form={(entry) => <ContentForm kind="achievements" initial={entry} />}
        getTitle={(entry) => entry.title}
        table="achievements"
        title="Achievements"
        certificate={(entry) => (
          <CertificateImageControl
            achievementId={entry.id}
            certificate={entry.certificate}
          />
        )}
      />
      <ContentCollection
        entries={currentlyExploring}
        form={(entry) => (
          <ContentForm kind="currently_exploring" initial={entry} />
        )}
        getTitle={(entry) => `${entry.title} · ${entry.topic}`}
        table="currently_exploring"
        title="Currently exploring"
      />
    </div>
  );
}
