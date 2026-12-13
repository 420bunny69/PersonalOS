"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import {
  deleteSkill,
  deleteSkillCategory,
  reorderSkill,
  reorderSkillCategory,
  saveSkill,
  saveSkillCategory,
} from "@/app/admin/skills/actions";
import type { ContentActionResult } from "@/app/admin/skills/actions";
import type { Tables } from "@/lib/supabase/types";
import {
  skillCategorySchema,
  skillSchema,
} from "@/lib/validation/admin-content";

type Category = Tables<"skill_categories">;
type Skill = Tables<"skills">;

const fieldClass =
  "mt-1.5 block w-full min-w-0 rounded-xl border border-border bg-background px-3 py-2.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/15";
const statusClass =
  "rounded-lg border border-border bg-background px-2.5 py-2 text-xs capitalize";

function value(form: FormData, key: string): string {
  const item = form.get(key);
  return typeof item === "string" ? item : "";
}

export function SkillsEditor({
  categories,
  skills,
}: {
  categories: Category[];
  skills: Skill[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState("");

  function run<T>(
    action: () => Promise<ContentActionResult<T>>,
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

  function saveCategory(event: FormEvent<HTMLFormElement>, category?: Category) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsed = skillCategorySchema.safeParse({
      slug: value(form, "slug"),
      name: value(form, "name"),
      description: value(form, "description"),
      status: value(form, "status") || "draft",
    });
    if (!parsed.success) {
      setMessage(parsed.error.issues[0]?.message || "Check the category fields.");
      return;
    }
    run(
      () => saveSkillCategory(category?.id ?? null, parsed.data),
      category ? "Category updated." : "Category added as a draft."
    );
  }

  function saveSkillForm(event: FormEvent<HTMLFormElement>, skill?: Skill) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const parsed = skillSchema.safeParse({
      category_id: value(form, "category_id"),
      name: value(form, "name"),
      icon_key: value(form, "icon_key"),
      description: value(form, "description"),
      status: value(form, "status") || "draft",
    });
    if (!parsed.success) {
      setMessage(parsed.error.issues[0]?.message || "Check the skill fields.");
      return;
    }
    run(
      () => saveSkill(skill?.id ?? null, parsed.data),
      skill ? "Skill updated." : "Skill added as a draft."
    );
  }

  return (
    <div className="space-y-8">
      {message && (
        <p aria-live="polite" className="rounded-xl border border-border bg-muted/60 px-4 py-3 text-sm" role="status">
          {message}
        </p>
      )}

      <section className="space-y-4">
        <div>
          <h2 className="text-xl font-semibold">Skill categories</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Categories and skills are private drafts until published.
          </p>
        </div>
        <form
          className="grid gap-3 rounded-2xl border border-border bg-card p-4 sm:grid-cols-2 lg:grid-cols-4"
          onSubmit={(event) => saveCategory(event)}
        >
          <label className="text-xs font-medium">
            Name
            <input className={fieldClass} maxLength={100} name="name" required />
          </label>
          <label className="text-xs font-medium">
            Slug
            <input className={fieldClass} maxLength={80} name="slug" placeholder="web-development" required />
          </label>
          <label className="text-xs font-medium">
            Description
            <input className={fieldClass} maxLength={1000} name="description" />
          </label>
          <div className="flex items-end">
            <button className="min-h-10 w-full rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground disabled:opacity-50" disabled={pending} type="submit">
              Add category
            </button>
          </div>
        </form>

        {categories.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-border p-6 text-sm text-muted-foreground">
            No categories yet. Add one above to begin adding skills.
          </p>
        ) : (
          <div className="space-y-4">
            {categories.map((category, index) => {
              const categorySkills = skills.filter(
                ({ category_id }) => category_id === category.id
              );
              return (
                <section
                  className="space-y-4 rounded-2xl border border-border bg-card p-4 sm:p-5"
                  key={category.id}
                >
                  <form
                    className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
                    onSubmit={(event) => saveCategory(event, category)}
                  >
                    <label className="text-xs font-medium">
                      Category name
                      <input className={fieldClass} defaultValue={category.name} maxLength={100} name="name" required />
                    </label>
                    <label className="text-xs font-medium">
                      Slug
                      <input className={fieldClass} defaultValue={category.slug} maxLength={80} name="slug" required />
                    </label>
                    <label className="text-xs font-medium">
                      Description
                      <input className={fieldClass} defaultValue={category.description ?? ""} maxLength={1000} name="description" />
                    </label>
                    <div className="flex flex-wrap items-end gap-2">
                      <select aria-label={`${category.name} status`} className={statusClass} defaultValue={category.status} name="status">
                        <option value="draft">Draft</option>
                        <option value="published">Published</option>
                        <option value="archived">Archived</option>
                      </select>
                      <button className="min-h-9 rounded-full bg-primary px-3 text-xs font-semibold text-primary-foreground disabled:opacity-50" disabled={pending} type="submit">
                        Save
                      </button>
                      <button aria-label={`Move ${category.name} up`} className="size-9 rounded-full border border-border disabled:opacity-40" disabled={pending || index === 0} onClick={() => run(() => reorderSkillCategory(category.id, "up"), "Category order updated.")} type="button">↑</button>
                      <button aria-label={`Move ${category.name} down`} className="size-9 rounded-full border border-border disabled:opacity-40" disabled={pending || index === categories.length - 1} onClick={() => run(() => reorderSkillCategory(category.id, "down"), "Category order updated.")} type="button">↓</button>
                      <button
                        className="min-h-9 rounded-full border border-destructive/30 px-3 text-xs font-medium text-destructive disabled:opacity-50"
                        disabled={pending}
                        onClick={() => {
                          if (window.confirm(`Delete category "${category.name}"? It must not contain skills.`)) {
                            run(() => deleteSkillCategory(category.id), "Category deleted.");
                          }
                        }}
                        type="button"
                      >
                        Delete
                      </button>
                    </div>
                  </form>

                  <div className="border-t border-border pt-4">
                    <h3 className="text-sm font-semibold">Skills in {category.name}</h3>
                    <form className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5" onSubmit={(event) => saveSkillForm(event)}>
                      <input name="category_id" type="hidden" value={category.id} />
                      <label className="text-xs font-medium">
                        Skill name
                        <input className={fieldClass} maxLength={100} name="name" required />
                      </label>
                      <label className="text-xs font-medium">
                        Icon key
                        <input className={fieldClass} maxLength={120} name="icon_key" />
                      </label>
                      <label className="text-xs font-medium">
                        Description
                        <input className={fieldClass} maxLength={1000} name="description" />
                      </label>
                      <div className="flex items-end">
                        <button className="min-h-10 w-full rounded-full border border-border px-3 text-xs font-semibold disabled:opacity-50" disabled={pending || category.status === "archived"} type="submit">
                          Add skill
                        </button>
                      </div>
                    </form>
                    {categorySkills.length > 0 && (
                      <ul className="mt-4 divide-y divide-border">
                        {categorySkills.map((skill, skillIndex) => (
                          <li className="py-3" key={skill.id}>
                            <form className="grid gap-2 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1.5fr_auto]" onSubmit={(event) => saveSkillForm(event, skill)}>
                              <input name="category_id" type="hidden" value={category.id} />
                              <label className="text-xs font-medium">
                                Name
                                <input className={fieldClass} defaultValue={skill.name} maxLength={100} name="name" required />
                              </label>
                              <label className="text-xs font-medium">
                                Icon key
                                <input className={fieldClass} defaultValue={skill.icon_key ?? ""} maxLength={120} name="icon_key" />
                              </label>
                              <label className="text-xs font-medium">
                                Description
                                <input className={fieldClass} defaultValue={skill.description ?? ""} maxLength={1000} name="description" />
                              </label>
                              <div className="flex flex-wrap items-end gap-2">
                                <select aria-label={`${skill.name} status`} className={statusClass} defaultValue={skill.status} name="status">
                                  <option value="draft">Draft</option>
                                  <option value="published">Published</option>
                                  <option value="archived">Archived</option>
                                </select>
                                <button className="min-h-9 rounded-full bg-primary px-3 text-xs font-semibold text-primary-foreground disabled:opacity-50" disabled={pending} type="submit">Save</button>
                                <button aria-label={`Move ${skill.name} up`} className="size-9 rounded-full border border-border disabled:opacity-40" disabled={pending || skillIndex === 0} onClick={() => run(() => reorderSkill(skill.id, "up"), "Skill order updated.")} type="button">↑</button>
                                <button aria-label={`Move ${skill.name} down`} className="size-9 rounded-full border border-border disabled:opacity-40" disabled={pending || skillIndex === categorySkills.length - 1} onClick={() => run(() => reorderSkill(skill.id, "down"), "Skill order updated.")} type="button">↓</button>
                                <button className="min-h-9 rounded-full border border-destructive/30 px-3 text-xs font-medium text-destructive disabled:opacity-50" disabled={pending} onClick={() => {
                                  if (window.confirm(`Delete skill "${skill.name}"?`)) {
                                    run(() => deleteSkill(skill.id), "Skill deleted.");
                                  }
                                }} type="button">Delete</button>
                              </div>
                            </form>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
