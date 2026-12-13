"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import {
  publishDraftProfile,
  saveDraftProfile,
} from "@/app/admin/profile/actions";
import type { ProfileActionResult } from "@/app/admin/profile/actions";
import type { Tables } from "@/lib/supabase/types";
import { profileSchema } from "@/lib/validation/admin-content";

type Profile = Tables<"profiles">;
const fieldClass =
  "mt-1.5 block w-full min-w-0 rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15";

function value(form: FormData, key: string): string {
  const item = form.get(key);
  return typeof item === "string" ? item : "";
}

export function ProfileEditor({ profile }: { profile: Profile }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const [fieldErrors, setFieldErrors] = useState<
    Record<string, string[] | undefined>
  >({});

  function showResult(result: ProfileActionResult, success: string) {
    if (!result.success) {
      setMessage(result.error);
      if (result.fieldErrors) setFieldErrors(result.fieldErrors);
      return false;
    }
    setMessage(result.warning || success);
    router.refresh();
    return true;
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setFieldErrors({});
    const form = new FormData(event.currentTarget);
    const parsed = profileSchema.safeParse({
      full_name: value(form, "full_name"),
      headline: value(form, "headline"),
      short_bio: value(form, "short_bio"),
      about_markdown: value(form, "about_markdown"),
      location: value(form, "location"),
      email: value(form, "email"),
      availability_status: value(form, "availability_status"),
      availability_text: value(form, "availability_text"),
      interests: value(form, "interests"),
      learning_goals: value(form, "learning_goals"),
    });
    if (!parsed.success) {
      setFieldErrors(parsed.error.flatten().fieldErrors);
      setMessage(parsed.error.issues[0]?.message || "Check the profile fields.");
      return;
    }
    startTransition(async () => {
      try {
        const result = await saveDraftProfile(parsed.data);
        showResult(result, "Draft profile saved.");
      } catch {
        setMessage("The draft profile could not be saved. Refresh and try again.");
      }
    });
  }

  function publish() {
    setMessage("");
    startTransition(async () => {
      try {
        const result = await publishDraftProfile();
        showResult(result, "Draft profile published.");
      } catch {
        setMessage("The profile could not be published. Refresh and try again.");
      }
    });
  }

  function fieldError(name: string) {
    return fieldErrors[name]?.[0] ? (
      <span className="mt-1 block text-xs text-destructive">
        {fieldErrors[name][0]}
      </span>
    ) : null;
  }

  return (
    <div className="space-y-6">
      {message && (
        <p aria-live="polite" className="rounded-xl border border-border bg-muted/60 px-4 py-3 text-sm" role="status">
          {message}
        </p>
      )}
      <form className="space-y-6" onSubmit={save}>
        <section className="grid gap-5 rounded-2xl border border-border bg-card p-5 sm:grid-cols-2 sm:p-7">
          <label className="text-sm font-medium">
            Full name
            <input className={fieldClass} defaultValue={profile.full_name} maxLength={160} name="full_name" required />
            {fieldError("full_name")}
          </label>
          <label className="text-sm font-medium">
            Headline
            <input className={fieldClass} defaultValue={profile.headline} maxLength={240} name="headline" required />
            {fieldError("headline")}
          </label>
          <label className="text-sm font-medium sm:col-span-2">
            Short bio
            <textarea className={fieldClass} defaultValue={profile.short_bio} maxLength={1000} name="short_bio" required rows={3} />
            {fieldError("short_bio")}
          </label>
          <label className="text-sm font-medium sm:col-span-2">
            About (Markdown)
            <textarea className={fieldClass} defaultValue={profile.about_markdown} maxLength={20_000} name="about_markdown" rows={8} />
            {fieldError("about_markdown")}
          </label>
          <label className="text-sm font-medium">
            Location
            <input className={fieldClass} defaultValue={profile.location ?? ""} maxLength={160} name="location" />
            {fieldError("location")}
          </label>
          <label className="text-sm font-medium">
            Public contact email
            <input className={fieldClass} defaultValue={profile.email ?? ""} maxLength={254} name="email" type="email" />
            {fieldError("email")}
          </label>
          <label className="text-sm font-medium">
            Availability
            <select className={fieldClass} defaultValue={profile.availability_status} name="availability_status">
              <option value="open">Open</option>
              <option value="limited">Limited</option>
              <option value="unavailable">Unavailable</option>
              <option value="hidden">Hidden</option>
            </select>
            {fieldError("availability_status")}
          </label>
          <label className="text-sm font-medium">
            Availability label
            <input className={fieldClass} defaultValue={profile.availability_text ?? ""} maxLength={240} name="availability_text" />
            {fieldError("availability_text")}
          </label>
          <label className="text-sm font-medium">
            Interests (one per line)
            <textarea className={fieldClass} defaultValue={profile.interests.join("\n")} name="interests" rows={4} />
            {fieldError("interests")}
          </label>
          <label className="text-sm font-medium">
            Learning goals (one per line)
            <textarea className={fieldClass} defaultValue={profile.learning_goals.join("\n")} name="learning_goals" rows={4} />
            {fieldError("learning_goals")}
          </label>
          <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
            <button className="inline-flex min-h-11 items-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground disabled:opacity-50" disabled={pending} type="submit">
              Save draft profile
            </button>
            <span className="text-xs text-muted-foreground">
              Saves only to the draft profile; the published profile remains unchanged.
            </span>
          </div>
        </section>
      </form>
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-primary/20 bg-primary/5 p-5">
        <div>
          <h2 className="font-semibold">Publish profile</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Publishes the currently saved draft profile using the database RPC.
            Save your latest edits before publishing.
          </p>
        </div>
        <button className="inline-flex min-h-11 items-center rounded-full border border-primary/30 px-5 text-sm font-semibold text-primary disabled:opacity-50" disabled={pending} onClick={publish} type="button">
          Publish saved draft
        </button>
      </section>
    </div>
  );
}
