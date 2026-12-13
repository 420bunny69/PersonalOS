import type { Metadata } from "next";
import { ExperienceEditor } from "@/components/admin/experience/experience-editor";
import { getAdminExperienceContent } from "@/lib/db/admin-experience";

export const metadata: Metadata = {
  title: "Education & activities | PersonalOS Admin",
};

export default async function AdminExperiencePage() {
  const content = await getAdminExperienceContent();

  return (
    <div className="space-y-8">
      <header>
        <p className="text-sm font-medium text-primary">Content</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">
          Education & activities
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Manage education, experience, achievements, and topics you are exploring.
        </p>
      </header>
      <ExperienceEditor {...content} />
    </div>
  );
}
