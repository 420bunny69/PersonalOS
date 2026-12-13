"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import {
  deleteSocialLink,
  reorderSocialLink,
  saveSocialLink,
} from "@/app/admin/social-links/actions";
import type { SocialLinkActionResult } from "@/app/admin/social-links/actions";
import type { Tables } from "@/lib/supabase/types";
import { socialLinkSchema } from "@/lib/validation/admin-content";

type SocialLink = Tables<"social_links">;
const fieldClass =
  "mt-1.5 block w-full min-w-0 rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15";

function value(form: FormData, key: string): string {
  const item = form.get(key);
  return typeof item === "string" ? item : "";
}

export function SocialLinksEditor({ links }: { links: SocialLink[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");

  function run<T>(
    action: () => Promise<SocialLinkActionResult<T>>,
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
        setMessage("The change could not be completed. Refresh and try again.");
      }
    });
  }

  function save(event: FormEvent<HTMLFormElement>, link?: SocialLink) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsed = socialLinkSchema.safeParse({
      platform: value(form, "platform"),
      label: value(form, "label"),
      url: value(form, "url"),
      icon_key: value(form, "icon_key"),
      status: value(form, "status") || "draft",
    });
    if (!parsed.success) {
      setMessage(parsed.error.issues[0]?.message || "Check the social link fields.");
      return;
    }
    run(
      () => saveSocialLink(link?.id ?? null, parsed.data),
      link ? "Social link updated." : "Social link added as a draft."
    );
  }

  return (
    <div className="space-y-6">
      {message && (
        <p aria-live="polite" className="rounded-xl border border-border bg-muted/60 px-4 py-3 text-sm" role="status">
          {message}
        </p>
      )}
      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-semibold">Add a social link</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            New links are drafts and will not appear publicly until published.
          </p>
        </div>
        <form className="grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-5" onSubmit={(event) => save(event)}>
          <label className="text-xs font-medium">
            Platform key
            <input className={fieldClass} maxLength={60} name="platform" placeholder="github" required />
          </label>
          <label className="text-xs font-medium">
            Display label
            <input className={fieldClass} maxLength={100} name="label" placeholder="GitHub" required />
          </label>
          <label className="text-xs font-medium lg:col-span-2">
            URL
            <input className={fieldClass} maxLength={2048} name="url" placeholder="https://github.com/username" required type="url" />
          </label>
          <label className="text-xs font-medium">
            Icon key (optional)
            <input className={fieldClass} maxLength={120} name="icon_key" />
          </label>
          <div className="sm:col-span-2 lg:col-span-5">
            <button className="min-h-10 rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-50" disabled={pending} type="submit">
              Add social link
            </button>
          </div>
        </form>
      </section>

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">Social links</h2>
        {links.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-border p-6 text-sm text-muted-foreground">
            No social links yet.
          </p>
        ) : (
          <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card px-4 sm:px-5">
            {links.map((link, index) => (
              <li className="py-4" key={link.id}>
                <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[0.8fr_1fr_1.7fr_0.8fr_auto]" onSubmit={(event) => save(event, link)}>
                  <label className="text-xs font-medium">
                    Platform
                    <input className={fieldClass} defaultValue={link.platform} maxLength={60} name="platform" required />
                  </label>
                  <label className="text-xs font-medium">
                    Label
                    <input className={fieldClass} defaultValue={link.label} maxLength={100} name="label" required />
                  </label>
                  <label className="text-xs font-medium">
                    URL
                    <input className={fieldClass} defaultValue={link.url} maxLength={2048} name="url" required type="url" />
                  </label>
                  <label className="text-xs font-medium">
                    Icon key
                    <input className={fieldClass} defaultValue={link.icon_key ?? ""} maxLength={120} name="icon_key" />
                  </label>
                  <div className="flex flex-wrap items-end gap-2">
                    <select aria-label={`${link.label} status`} className="rounded-lg border border-border bg-background px-2.5 py-2 text-xs capitalize" defaultValue={link.status} name="status">
                      <option value="draft">Draft</option>
                      <option value="published">Published</option>
                      <option value="archived">Archived</option>
                    </select>
                    <button className="min-h-9 rounded-full bg-primary px-3 text-xs font-semibold text-primary-foreground disabled:opacity-50" disabled={pending} type="submit">Save</button>
                    <button aria-label={`Move ${link.label} up`} className="size-9 rounded-full border border-border disabled:opacity-40" disabled={pending || index === 0} onClick={() => run(() => reorderSocialLink(link.id, "up"), "Social link order updated.")} type="button">↑</button>
                    <button aria-label={`Move ${link.label} down`} className="size-9 rounded-full border border-border disabled:opacity-40" disabled={pending || index === links.length - 1} onClick={() => run(() => reorderSocialLink(link.id, "down"), "Social link order updated.")} type="button">↓</button>
                    <button className="min-h-9 rounded-full border border-destructive/30 px-3 text-xs font-medium text-destructive disabled:opacity-50" disabled={pending} onClick={() => {
                      if (window.confirm(`Delete social link "${link.label}"?`)) {
                        run(() => deleteSocialLink(link.id), "Social link deleted.");
                      }
                    }} type="button">Delete</button>
                  </div>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
