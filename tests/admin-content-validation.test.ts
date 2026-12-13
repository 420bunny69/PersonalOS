import { describe, expect, it } from "vitest";
import {
  profileSchema,
  skillCategorySchema,
  skillSchema,
  socialLinkSchema,
} from "@/lib/validation/admin-content";

describe("admin content validation", () => {
  it("normalizes list fields in profile data", () => {
    const parsed = profileSchema.safeParse({
      full_name: " Ada Lovelace ",
      headline: "Engineer",
      short_bio: "Builder",
      about_markdown: "",
      location: "",
      email: "",
      availability_status: "open",
      availability_text: "",
      interests: "Math\nWriting, Music",
      learning_goals: "Compilers",
    });

    expect(parsed.success).toBe(true);
    if (!parsed.success) return;
    expect(parsed.data.full_name).toBe("Ada Lovelace");
    expect(parsed.data.location).toBeNull();
    expect(parsed.data.interests).toEqual(["Math", "Writing", "Music"]);
  });

  it("rejects malformed category slugs, unsupported statuses, and unsafe URLs", () => {
    const category = {
      slug: "web-development",
      name: "Web Development",
      description: "",
      status: "draft",
    };
    expect(
      skillCategorySchema.safeParse({ ...category, slug: "../web" }).success
    ).toBe(false);
    expect(
      skillCategorySchema.safeParse({ ...category, status: "hidden" }).success
    ).toBe(false);
    expect(
      socialLinkSchema.safeParse({
        platform: "github",
        label: "GitHub",
        url: "javascript:alert(1)",
        icon_key: "",
        status: "published",
      }).success
    ).toBe(false);
  });

  it("requires a category and non-empty names for skills", () => {
    expect(
      skillSchema.safeParse({
        category_id: "8a7304b5-393a-4b9a-93ae-2343aab34a90",
        name: "TypeScript",
        icon_key: "",
        description: "",
        status: "draft",
      }).success
    ).toBe(true);
    expect(
      skillSchema.safeParse({
        category_id: "not-a-uuid",
        name: " ",
        status: "draft",
      }).success
    ).toBe(false);
  });
});
