"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { requireAdminAction } from "@/lib/auth/require-admin";
import { sectionRegistry } from "@/lib/sections/registry";
import type { Json } from "@/lib/supabase/types";

export type SectionActionResult =
  | { success: true; warning?: string }
  | { success: false; error: string };

const sectionIdSchema = z.string().uuid();
const saveSectionSchema = z.object({
  id: sectionIdSchema,
  title: z.string().trim().min(1).max(160),
  description: z.string().max(2000),
  is_enabled: z.boolean(),
  config: z.record(z.string(), z.unknown()),
});
const reorderSectionsSchema = z.object({
  ids: z
    .array(sectionIdSchema)
    .max(100)
    .superRefine((ids, context) => {
      if (new Set(ids).size !== ids.length) {
        context.addIssue({
          code: "custom",
          message: "Section identifiers must be unique.",
        });
      }
    }),
});
const publishSectionsSchema = z.object({}).strict();

function isJson(value: unknown): value is Json {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "boolean"
  ) {
    return true;
  }
  if (typeof value === "number") return Number.isFinite(value);
  if (Array.isArray(value)) return value.every(isJson);
  if (typeof value !== "object") return false;
  return Object.values(value).every(isJson);
}

function isConfigJson(value: unknown): value is NonNullable<Json> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Object.values(value).every(isJson)
  );
}

function getSectionDefinition(sectionKey: string) {
  if (!Object.hasOwn(sectionRegistry, sectionKey)) return null;
  return sectionRegistry[sectionKey as keyof typeof sectionRegistry];
}

async function writeSectionAudit(
  session: Awaited<ReturnType<typeof requireAdminAction>>,
  entry: {
    action: string;
    entityId?: string;
    summary: string;
    diff: Json;
  }
): Promise<string | null> {
  const { error } = await session.supabase.from("admin_audit_logs").insert({
    admin_user_id: session.user.id,
    action: entry.action,
    entity_type: "site_sections",
    entity_id: entry.entityId ?? null,
    summary: entry.summary,
    diff: entry.diff,
  });
  if (!error) return null;

  console.error("[admin/sections] Audit log insert failed", {
    code: error.code,
    action: entry.action,
  });
  return "The change was saved, but its audit record could not be written.";
}

function revalidateDraftViews(): void {
  revalidatePath("/admin/sections");
  revalidatePath("/preview");
}

export async function saveDraftSection(
  input: unknown
): Promise<SectionActionResult> {
  const session = await requireAdminAction();
  const parsed = saveSectionSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "Check the section fields and try again." };
  }

  const { data: current, error: loadError } = await session.supabase
    .from("site_sections")
    .select("id, section_key")
    .eq("id", parsed.data.id)
    .eq("stage", "draft")
    .maybeSingle();
  if (loadError) {
    console.error("[admin/sections] Could not load draft section", {
      code: loadError.code,
    });
    return {
      success: false,
      error: "The draft section could not be loaded. Refresh and try again.",
    };
  }
  if (!current) {
    return { success: false, error: "This draft section no longer exists." };
  }

  const definition = getSectionDefinition(current.section_key);
  if (!definition) {
    return {
      success: false,
      error: "This section has no registered configuration schema.",
    };
  }
  const parsedConfig = definition.configSchema.safeParse(parsed.data.config);
  if (!parsedConfig.success || !isConfigJson(parsedConfig.data)) {
    return {
      success: false,
      error:
        parsedConfig.success
          ? "The section configuration must contain only JSON values."
          : parsedConfig.error.issues[0]?.message ||
            "The section configuration is invalid.",
    };
  }

  const { data: saved, error: saveError } = await session.supabase
    .from("site_sections")
    .update({
      title: parsed.data.title,
      description: parsed.data.description || null,
      is_enabled: parsed.data.is_enabled,
      config: parsedConfig.data,
    })
    .eq("id", current.id)
    .eq("stage", "draft")
    .select("id")
    .maybeSingle();
  if (saveError || !saved) {
    console.error("[admin/sections] Could not save draft section", {
      code: saveError?.code,
    });
    return {
      success: false,
      error: "The draft section could not be saved. Refresh and try again.",
    };
  }

  const warning = await writeSectionAudit(session, {
    action: "update_draft_site_section",
    entityId: saved.id,
    summary: `Updated draft section "${parsed.data.title}".`,
    diff: {
      stage: "draft",
      title: parsed.data.title,
      description: parsed.data.description || null,
      is_enabled: parsed.data.is_enabled,
      config: parsedConfig.data,
    },
  });
  revalidateDraftViews();
  return { success: true, ...(warning ? { warning } : {}) };
}

export async function reorderDraftSections(
  input: unknown
): Promise<SectionActionResult> {
  const session = await requireAdminAction();
  const parsed = reorderSectionsSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "The section order is invalid." };
  }

  const { data: sections, error: loadError } = await session.supabase
    .from("site_sections")
    .select("id, display_order")
    .eq("stage", "draft")
    .order("display_order", { ascending: true });
  if (loadError) {
    console.error("[admin/sections] Could not load section order", {
      code: loadError.code,
    });
    return {
      success: false,
      error: "The section order could not be loaded. Refresh and try again.",
    };
  }

  const currentSections = sections ?? [];
  const currentIds = new Set(currentSections.map(({ id }) => id));
  const ids = parsed.data.ids;
  if (
    ids.length !== currentIds.size ||
    ids.some((id) => !currentIds.has(id))
  ) {
    return {
      success: false,
      error: "The section list changed. Refresh before reordering.",
    };
  }

  const changed: Array<{ id: string; previousOrder: number }> = [];
  for (const [index, id] of ids.entries()) {
    const section = currentSections.find((candidate) => candidate.id === id);
    if (!section) {
      return {
        success: false,
        error: "The section list changed. Refresh before reordering.",
      };
    }

    const nextOrder = index + 1;
    if (section.display_order === nextOrder) continue;

    const { data: updated, error: saveError } = await session.supabase
      .from("site_sections")
      .update({ display_order: nextOrder })
      .eq("id", id)
      .eq("stage", "draft")
      .select("id")
      .maybeSingle();
    if (saveError || !updated) {
      console.error("[admin/sections] Could not save section order", {
        code: saveError?.code,
        sectionId: id,
      });
      let rollbackFailed = false;
      for (const previous of changed.reverse()) {
        const { error: rollbackError } = await session.supabase
          .from("site_sections")
          .update({ display_order: previous.previousOrder })
          .eq("id", previous.id)
          .eq("stage", "draft");
        if (rollbackError) {
          rollbackFailed = true;
          console.error("[admin/sections] Section order rollback failed", {
            code: rollbackError.code,
            sectionId: previous.id,
          });
        }
      }
      if (rollbackFailed) revalidateDraftViews();
      return {
        success: false,
        error: rollbackFailed
          ? "The new order could not be saved or restored. Refresh and check the draft sections."
          : "The new order could not be saved. The original order was restored.",
      };
    }
    changed.push({ id, previousOrder: section.display_order });
  }

  const warning = await writeSectionAudit(session, {
    action: "reorder_draft_site_sections",
    summary: `Reordered ${ids.length} draft sections.`,
    diff: { stage: "draft", section_ids: ids },
  });
  revalidateDraftViews();
  return { success: true, ...(warning ? { warning } : {}) };
}

export async function publishDraftSections(
  input: unknown = {}
): Promise<SectionActionResult> {
  const session = await requireAdminAction();
  const parsed = publishSectionsSchema.safeParse(input);
  if (!parsed.success) {
    return { success: false, error: "The publish request is invalid." };
  }

  const { error } = await session.supabase.rpc("publish_site_sections");
  if (error) {
    console.error("[admin/sections] Could not publish draft sections", {
      code: error.code,
    });
    return {
      success: false,
      error:
        error.code === "42501"
          ? "Admin access is required to publish sections."
          : "Draft sections could not be published. Please try again.",
    };
  }

  const warning = await writeSectionAudit(session, {
    action: "publish_site_sections",
    summary: "Published draft site sections.",
    diff: { stage: "published" },
  });
  revalidateTag("portfolio:published", { expire: 0 });
  revalidatePath("/");
  revalidateDraftViews();
  return { success: true, ...(warning ? { warning } : {}) };
}
