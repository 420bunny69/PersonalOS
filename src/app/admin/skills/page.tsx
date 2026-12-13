import type { Metadata } from "next";
import { SkillsEditor } from "@/components/admin/skills/skills-editor";
import { getAdminSkills } from "@/lib/db/admin-content";

export const metadata: Metadata = {
  title: "Skills | PersonalOS Admin",
};

export default async function AdminSkillsPage() {
  const { categories, skills } = await getAdminSkills();
  const publishedCategoryCount = categories.filter(
    ({ status }) => status === "published"
  ).length;
  const publishedSkillCount = skills.filter(
    ({ status }) => status === "published"
  ).length;

  return (
    <div className="space-y-8">
      <header>
        <p className="text-sm font-medium text-primary">Content</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">
          Skills & categories
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Organize, order, and publish technical skills and their categories.
        </p>
      </header>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground">Published categories</p>
          <p className="mt-1 text-2xl font-semibold">
            {publishedCategoryCount} / {categories.length}
          </p>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="text-sm text-muted-foreground">Published skills</p>
          <p className="mt-1 text-2xl font-semibold">
            {publishedSkillCount} / {skills.length}
          </p>
        </div>
      </div>
      <SkillsEditor categories={categories} skills={skills} />
    </div>
  );
}
