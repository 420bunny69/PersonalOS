import "server-only";

import { createClient } from "@/lib/supabase/server";
import { getSectionConfigForm } from "@/lib/sections/registry";
import type { Tables } from "@/lib/supabase/types";

export async function getDraftSections() {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("site_sections")
    .select("*")
    .eq("stage", "draft")
    .order("display_order", { ascending: true });

  if (error) {
    console.error("[admin/sections] Could not load draft sections", {
      code: error.code,
    });
    throw new Error("Draft sections could not be loaded. Refresh and try again.");
  }

  return (data ?? []).map((section: Tables<"site_sections">) => ({
    section,
    configForm: getSectionConfigForm(section.section_key, section.config),
  }));
}
