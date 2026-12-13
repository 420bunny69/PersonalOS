import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/lib/supabase/types";

export async function getAdminSkills() {
  const supabase = await createClient();
  const [{ data: categories, error: categoryError }, { data: skills, error: skillError }] =
    await Promise.all([
      supabase
        .from("skill_categories")
        .select("*")
        .order("display_order", { ascending: true })
        .order("name", { ascending: true }),
      supabase
        .from("skills")
        .select("*")
        .order("category_id", { ascending: true })
        .order("display_order", { ascending: true })
        .order("name", { ascending: true }),
    ]);
  if (categoryError || skillError) {
    console.error("[admin/skills] Could not load skills content", {
      categoryCode: categoryError?.code,
      skillCode: skillError?.code,
    });
    throw new Error("Skills could not be loaded. Refresh and try again.");
  }
  return { categories: categories ?? [], skills: skills ?? [] };
}

export async function getAdminSocialLinks(): Promise<Tables<"social_links">[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("social_links")
    .select("*")
    .order("display_order", { ascending: true })
    .order("label", { ascending: true });
  if (error) {
    console.error("[admin/social-links] Could not load social links", {
      code: error.code,
    });
    throw new Error("Social links could not be loaded. Refresh and try again.");
  }
  return data ?? [];
}

export async function getDraftProfile(): Promise<Tables<"profiles"> | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("stage", "draft")
    .maybeSingle();
  if (error) {
    console.error("[admin/profile] Could not load draft profile", {
      code: error.code,
    });
    throw new Error("The draft profile could not be loaded. Refresh and try again.");
  }
  return data;
}

export async function getProfilePreview(): Promise<{
  draft: Tables<"profiles"> | null;
  published: Tables<"profiles"> | null;
}> {
  const supabase = await createClient();
  const [{ data: draft, error: draftError }, { data: published, error: publishedError }] =
    await Promise.all([
      supabase.from("profiles").select("*").eq("stage", "draft").maybeSingle(),
      supabase.from("profiles").select("*").eq("stage", "published").maybeSingle(),
    ]);
  if (draftError || publishedError) {
    console.error("[preview] Could not load profiles", {
      draftCode: draftError?.code,
      publishedCode: publishedError?.code,
    });
    throw new Error("Profile preview could not be loaded. Refresh and try again.");
  }
  return { draft, published };
}
