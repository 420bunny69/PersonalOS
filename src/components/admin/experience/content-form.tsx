"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import {
  saveAchievement,
  saveCurrentlyExploring,
  saveEducation,
  saveExperience,
} from "@/app/admin/experience/actions";
import {
  achievementSchema,
  currentlyExploringSchema,
  educationSchema,
  experienceSchema,
} from "@/lib/validation/admin-experience";
import type { AdminAchievement } from "@/lib/db/admin-experience";
import type { Tables } from "@/lib/supabase/types";

type Education = Tables<"education">;
type Experience = Tables<"experience">;
type CurrentlyExploring = Tables<"currently_exploring">;
type ActionResult<T = undefined> =
  | { success: true; data: T; warning?: string }
  | {
      success: false;
      error: string;
      fieldErrors?: Record<string, string[] | undefined>;
    };

type ContentFormProps =
  | { kind: "education"; initial: Education | null }
  | { kind: "experience"; initial: Experience | null }
  | { kind: "achievements"; initial: AdminAchievement | null }
  | { kind: "currently_exploring"; initial: CurrentlyExploring | null };

const fieldClassName =
  "mt-2 block w-full min-w-0 rounded-xl border border-border bg-background px-4 py-3 text-sm text-foreground outline-none transition placeholder:text-muted-foreground/70 focus:border-primary focus:ring-2 focus:ring-primary/15";

function getString(form: FormData, key: string): string {
  const value = form.get(key);
  return typeof value === "string" ? value : "";
}

function Field({
  label,
  name,
  defaultValue,
  required = false,
  type = "text",
  error,
  children,
}: {
  label: string;
  name: string;
  defaultValue?: string;
  required?: boolean;
  type?: string;
  error?: string;
  children?: ReactNode;
}) {
  return (
    <label className="block text-sm font-medium">
      {label}
      {children ?? (
        <input
          className={fieldClassName}
          defaultValue={defaultValue ?? ""}
          name={name}
          required={required}
          type={type}
        />
      )}
      {error && (
        <span className="mt-1 block text-xs text-destructive">{error}</span>
      )}
    </label>
  );
}

function TextareaField({
  label,
  name,
  defaultValue,
  error,
  rows = 3,
}: {
  label: string;
  name: string;
  defaultValue?: string;
  error?: string;
  rows?: number;
}) {
  return (
    <Field label={label} name={name} error={error}>
      <textarea
        className={fieldClassName}
        defaultValue={defaultValue ?? ""}
        name={name}
        rows={rows}
      />
    </Field>
  );
}

function CheckboxField({
  label,
  name,
  defaultChecked,
}: {
  label: string;
  name: string;
  defaultChecked: boolean;
}) {
  return (
    <label className="flex items-center gap-3 text-sm font-medium">
      <input
        className="size-4 accent-primary"
        defaultChecked={defaultChecked}
        name={name}
        type="checkbox"
      />
      {label}
    </label>
  );
}

function fieldError(
  errors: Record<string, string[] | undefined>,
  field: string
): string | undefined {
  return errors[field]?.[0];
}

function FormFields({
  props,
  errors,
}: {
  props: ContentFormProps;
  errors: Record<string, string[] | undefined>;
}) {
  switch (props.kind) {
    case "education":
      return (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Institution" name="institution" required defaultValue={props.initial?.institution ?? ""} error={fieldError(errors, "institution")} />
            <Field label="Degree" name="degree" required defaultValue={props.initial?.degree ?? ""} error={fieldError(errors, "degree")} />
            <Field label="Field of study" name="field_of_study" defaultValue={props.initial?.field_of_study ?? ""} error={fieldError(errors, "field_of_study")} />
            <Field label="Location" name="location" defaultValue={props.initial?.location ?? ""} error={fieldError(errors, "location")} />
            <Field label="Start date" name="start_date" required type="date" defaultValue={props.initial?.start_date ?? ""} error={fieldError(errors, "start_date")} />
            <Field label="End date" name="end_date" type="date" defaultValue={props.initial?.end_date ?? ""} error={fieldError(errors, "end_date")} />
            <Field label="Grade" name="grade_label" defaultValue={props.initial?.grade_label ?? ""} error={fieldError(errors, "grade_label")} />
          </div>
          <CheckboxField label="Currently studying here (clears the end date)" name="is_current" defaultChecked={props.initial?.is_current ?? false} />
          <TextareaField label="Description" name="description" defaultValue={props.initial?.description ?? ""} error={fieldError(errors, "description")} />
          <TextareaField label="Coursework (one item per line)" name="coursework" defaultValue={props.initial?.coursework.join("\n") ?? ""} error={fieldError(errors, "coursework")} />
        </>
      );
    case "experience":
      return (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Experience type" name="experience_type" required error={fieldError(errors, "experience_type")}>
              <select className={fieldClassName} defaultValue={props.initial?.experience_type ?? "full_time"} name="experience_type">
                <option value="internship">Internship</option>
                <option value="full_time">Full-time</option>
                <option value="freelance">Freelance</option>
                <option value="academic">Academic</option>
                <option value="club">Club</option>
                <option value="volunteering">Volunteering</option>
              </select>
            </Field>
            <Field label="Organization" name="organization" required defaultValue={props.initial?.organization ?? ""} error={fieldError(errors, "organization")} />
            <Field label="Role title" name="role_title" required defaultValue={props.initial?.role_title ?? ""} error={fieldError(errors, "role_title")} />
            <Field label="Location" name="location" defaultValue={props.initial?.location ?? ""} error={fieldError(errors, "location")} />
            <Field label="Start date" name="start_date" required type="date" defaultValue={props.initial?.start_date ?? ""} error={fieldError(errors, "start_date")} />
            <Field label="End date" name="end_date" type="date" defaultValue={props.initial?.end_date ?? ""} error={fieldError(errors, "end_date")} />
          </div>
          <CheckboxField label="Currently in this role (clears the end date)" name="is_current" defaultChecked={props.initial?.is_current ?? false} />
          <TextareaField label="Description" name="description" defaultValue={props.initial?.description ?? ""} error={fieldError(errors, "description")} />
          <TextareaField label="Highlights (one per line)" name="highlights" defaultValue={props.initial?.highlights.join("\n") ?? ""} error={fieldError(errors, "highlights")} />
          <TextareaField label="Technologies (one per line)" name="technologies" defaultValue={props.initial?.technologies.join("\n") ?? ""} error={fieldError(errors, "technologies")} />
        </>
      );
    case "achievements":
      return (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Title" name="title" required defaultValue={props.initial?.title ?? ""} error={fieldError(errors, "title")} />
            <Field label="Issuer" name="issuer" required defaultValue={props.initial?.issuer ?? ""} error={fieldError(errors, "issuer")} />
            <Field label="Category" name="category" required error={fieldError(errors, "category")}>
              <select className={fieldClassName} defaultValue={props.initial?.category ?? "certification"} name="category">
                <option value="certification">Certification</option>
                <option value="award">Award</option>
                <option value="competition">Competition</option>
                <option value="course">Course</option>
              </select>
            </Field>
            <Field label="Issue date" name="issued_date" type="date" defaultValue={props.initial?.issued_date ?? ""} error={fieldError(errors, "issued_date")} />
            <Field label="Credential URL (HTTPS only)" name="credential_url" type="url" defaultValue={props.initial?.credential_url ?? ""} error={fieldError(errors, "credential_url")} />
          </div>
          <TextareaField label="Description" name="description" defaultValue={props.initial?.description ?? ""} error={fieldError(errors, "description")} />
        </>
      );
    case "currently_exploring":
      return (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Title" name="title" required defaultValue={props.initial?.title ?? ""} error={fieldError(errors, "title")} />
            <Field label="Topic" name="topic" required defaultValue={props.initial?.topic ?? "Technology"} error={fieldError(errors, "topic")} />
            <Field label="Progress label" name="progress_label" defaultValue={props.initial?.progress_label ?? ""} error={fieldError(errors, "progress_label")} />
            <Field label="Resource URL" name="resource_url" type="url" defaultValue={props.initial?.resource_url ?? ""} error={fieldError(errors, "resource_url")} />
            <Field label="Icon key" name="icon_key" defaultValue={props.initial?.icon_key ?? ""} error={fieldError(errors, "icon_key")} />
          </div>
          <TextareaField label="Description" name="description" defaultValue={props.initial?.description ?? ""} error={fieldError(errors, "description")} />
        </>
      );
  }
}

export function ContentForm(props: ContentFormProps) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState("");
  const [fieldErrors, setFieldErrors] = useState<
    Record<string, string[] | undefined>
  >({});
  const isEditing = props.initial !== null;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    setFieldErrors({});
    const formElement = event.currentTarget;
    const formData = new FormData(formElement);
    const finish = async (
      result: ActionResult<{ id: string; status: string }>
    ) => {
      if (!result.success) {
        setFieldErrors(result.fieldErrors ?? {});
        setMessage(result.error);
        return;
      }
      setMessage(result.warning || (isEditing ? "Changes saved." : "Draft created."));
      if (!isEditing) formElement.reset();
      router.refresh();
    };

    startTransition(async () => {
      try {
        switch (props.kind) {
          case "education": {
            const parsed = educationSchema.safeParse({
              institution: getString(formData, "institution"),
              degree: getString(formData, "degree"),
              field_of_study: getString(formData, "field_of_study"),
              location: getString(formData, "location"),
              start_date: getString(formData, "start_date"),
              end_date: getString(formData, "end_date"),
              is_current: formData.get("is_current") === "on",
              grade_label: getString(formData, "grade_label"),
              description: getString(formData, "description"),
              coursework: getString(formData, "coursework"),
            });
            if (!parsed.success) {
              setFieldErrors(parsed.error.flatten().fieldErrors);
              setMessage("Check the highlighted education fields.");
              return;
            }
            await finish(await saveEducation(props.initial?.id ?? null, parsed.data));
            return;
          }
          case "experience": {
            const parsed = experienceSchema.safeParse({
              experience_type: getString(formData, "experience_type"),
              organization: getString(formData, "organization"),
              role_title: getString(formData, "role_title"),
              location: getString(formData, "location"),
              start_date: getString(formData, "start_date"),
              end_date: getString(formData, "end_date"),
              is_current: formData.get("is_current") === "on",
              description: getString(formData, "description"),
              highlights: getString(formData, "highlights"),
              technologies: getString(formData, "technologies"),
            });
            if (!parsed.success) {
              setFieldErrors(parsed.error.flatten().fieldErrors);
              setMessage("Check the highlighted experience fields.");
              return;
            }
            await finish(await saveExperience(props.initial?.id ?? null, parsed.data));
            return;
          }
          case "achievements": {
            const parsed = achievementSchema.safeParse({
              title: getString(formData, "title"),
              issuer: getString(formData, "issuer"),
              category: getString(formData, "category"),
              issued_date: getString(formData, "issued_date"),
              description: getString(formData, "description"),
              credential_url: getString(formData, "credential_url"),
            });
            if (!parsed.success) {
              setFieldErrors(parsed.error.flatten().fieldErrors);
              setMessage("Check the highlighted achievement fields.");
              return;
            }
            await finish(await saveAchievement(props.initial?.id ?? null, parsed.data));
            return;
          }
          case "currently_exploring": {
            const parsed = currentlyExploringSchema.safeParse({
              title: getString(formData, "title"),
              topic: getString(formData, "topic"),
              description: getString(formData, "description"),
              progress_label: getString(formData, "progress_label"),
              resource_url: getString(formData, "resource_url"),
              icon_key: getString(formData, "icon_key"),
            });
            if (!parsed.success) {
              setFieldErrors(parsed.error.flatten().fieldErrors);
              setMessage("Check the highlighted currently exploring fields.");
              return;
            }
            await finish(
              await saveCurrentlyExploring(props.initial?.id ?? null, parsed.data)
            );
            return;
          }
        }
      } catch {
        setMessage("The content could not be saved. Refresh and try again.");
      }
    });
  }

  return (
    <form className="space-y-4" onSubmit={handleSubmit}>
      <FormFields props={props} errors={fieldErrors} />
      <div className="flex flex-wrap items-center gap-3">
        <button
          className="inline-flex min-h-10 items-center justify-center rounded-full bg-primary px-5 text-sm font-semibold text-primary-foreground transition hover:opacity-90 disabled:opacity-50"
          disabled={isPending}
          type="submit"
        >
          {isPending ? "Saving..." : isEditing ? "Save changes" : "Create draft"}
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
