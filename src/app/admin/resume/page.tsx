import type { Metadata } from "next";
import { ResumeEditor } from "@/components/admin/resume/resume-editor";
import { getAdminResumes } from "@/lib/db/admin-resumes";

export const metadata: Metadata = {
  title: "Resume versions | PersonalOS Admin",
};

export default async function AdminResumePage() {
  const resumes = await getAdminResumes();

  return (
    <div className="space-y-8">
      <header>
        <p className="text-sm font-medium text-primary">Content</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">
          Resume management
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Upload private versions and control which published version is available to visitors.
        </p>
      </header>
      <ResumeEditor resumes={resumes} />
    </div>
  );
}
