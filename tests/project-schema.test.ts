import { describe, expect, it } from "vitest";
import {
  projectMediaRegistrationSchema,
  projectSchema,
} from "@/lib/validation/project";

describe("project validation", () => {
  it("normalizes list fields and permits optional project details", () => {
    const parsed = projectSchema.safeParse({
      slug: "personal-os",
      title: "PersonalOS",
      summary: "A modular portfolio CMS.",
      description: "",
      objectives: "",
      challenges: "",
      outcomes: "",
      category: "Full Stack",
      github_url: "",
      live_url: "",
      is_featured: false,
      features: "Content management\nPublishing",
      technologies: "Next.js, TypeScript\nSupabase",
    });

    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.features).toEqual(["Content management", "Publishing"]);
    expect(parsed.data.technologies).toEqual([
      "Next.js",
      "TypeScript",
      "Supabase",
    ]);
    expect(parsed.data.description).toBe("");
  });

  it("rejects unsafe slugs, malformed URLs, and oversized text", () => {
    const base = {
      slug: "valid-slug",
      title: "Project",
      summary: "A valid summary.",
      features: [],
      technologies: [],
      category: "Full Stack",
    };

    expect(projectSchema.safeParse({ ...base, slug: "../private" }).success).toBe(
      false
    );
    expect(
      projectSchema.safeParse({ ...base, live_url: "javascript:alert(1)" })
        .success
    ).toBe(false);
    expect(
      projectSchema.safeParse({ ...base, summary: "x".repeat(501) }).success
    ).toBe(false);
  });

  it("accepts image metadata only within the configured upload policy", () => {
    const registration = {
      projectId: "8a7304b5-393a-4b9a-93ae-2343aab34a90",
      storagePath:
        "projects/8a7304b5-393a-4b9a-93ae-2343aab34a90/asset-01.png",
      fileName: "project-screen.png",
      mimeType: "image/png",
      sizeBytes: 512,
      isCover: true,
    };

    expect(projectMediaRegistrationSchema.safeParse(registration).success).toBe(
      true
    );
    expect(
      projectMediaRegistrationSchema.safeParse({
        ...registration,
        mimeType: "image/svg+xml",
      }).success
    ).toBe(false);
    expect(
      projectMediaRegistrationSchema.safeParse({
        ...registration,
        sizeBytes: 5 * 1024 * 1024 + 1,
      }).success
    ).toBe(false);
    expect(
      projectMediaRegistrationSchema.safeParse({
        ...registration,
        storagePath: `projects/${registration.projectId}/../outside.png`,
      }).success
    ).toBe(false);
  });
});
