"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { requireAdminAction } from "@/lib/auth/require-admin";
import {
  siteSettingsEditorSchema,
  themeEditorSchema,
} from "@/lib/validation/admin-appearance";
import type { Json, Tables } from "@/lib/supabase/types";

export type AppearanceActionResult =
  | { success: true; warning?: string }
  | { success: false; error: string };

const emptyActionSchema = z.object({}).strict();

type AdminSession = Awaited<ReturnType<typeof requireAdminAction>>;
type ThemeRow = Tables<"themes">;
type SiteSettingsRow = Tables<"site_settings">;

const storedSeoMetadataSchema = z
  .object({
    keywords: z.array(z.string().trim().min(1).max(60)).max(20).default([]),
    canonical_url: z
      .string()
      .max(2048)
      .url()
      .refine((value) => value.startsWith("https://"))
      .nullable()
      .default(null),
    no_index: z.boolean().default(false),
  })
  .strict();

function parseThemeRow(theme: ThemeRow) {
  return themeEditorSchema.safeParse({
    name: theme.name,
    default_mode: theme.default_mode,
    light_tokens: theme.light_tokens,
    dark_tokens: theme.dark_tokens,
    typography: theme.typography,
    layout_tokens: theme.layout_tokens,
  });
}

function parseSiteSettingsRow(settings: SiteSettingsRow) {
  const seoMetadata = storedSeoMetadataSchema.safeParse(settings.seo_metadata);
  if (!seoMetadata.success) return seoMetadata;
  return siteSettingsEditorSchema.safeParse({
    site_title: settings.site_title,
    site_description: settings.site_description,
    favicon_media_id: settings.favicon_media_id,
    og_image_media_id: settings.og_image_media_id,
    footer_text: settings.footer_text ?? "",
    seo_metadata: seoMetadata.data,
  });
}

async function writeAppearanceAudit(
  session: AdminSession,
  entry: {
    action: string;
    entityType: "themes" | "site_settings";
    entityId?: string;
    summary: string;
    diff: Json;
  }
): Promise<string | null> {
  const { error } = await session.supabase.from("admin_audit_logs").insert({
    admin_user_id: session.user.id,
    action: entry.action,
    entity_type: entry.entityType,
    entity_id: entry.entityId ?? null,
    summary: entry.summary,
    diff: entry.diff,
  });
  if (!error) return null;

  console.error("[admin/appearance] Audit log insert failed", {
    code: error.code,
    action: entry.action,
    entityType: entry.entityType,
  });
  return "The change was saved, but its audit record could not be written.";
}

function revalidateDraftAppearance(): void {
  revalidatePath("/admin/appearance");
  revalidatePath("/preview");
}

function revalidatePublishedAppearance(): void {
  revalidateTag("portfolio:published", { expire: 0 });
  revalidatePath("/");
  revalidateDraftAppearance();
}

async function validatePublicImages(
  session: AdminSession,
  mediaIds: Array<string | null>
): Promise<string | null> {
  const ids = [...new Set(mediaIds.filter((id): id is string => id !== null))];
  if (ids.length === 0) return null;

  const { data, error } = await session.supabase
    .from("media_assets")
    .select("id, is_public, storage_bucket, mime_type")
    .in("id", ids);
  if (error) {
    console.error("[admin/appearance] Could not validate selected media", {
      code: error.code,
    });
    return "Selected images could not be verified. Refresh and try again.";
  }

  const validIds = new Set(
    (data ?? [])
      .filter(
        (asset) =>
          asset.is_public &&
          asset.storage_bucket === "portfolio-public" &&
          asset.mime_type.startsWith("image/") &&
          asset.mime_type !== "image/svg+xml"
      )
      .map(({ id }) => id)
  );
  return ids.every((id) => validIds.has(id))
    ? null
    : "Choose an existing public raster image for the favicon and social image.";
}

export async function saveDraftTheme(
  input: unknown
): Promise<AppearanceActionResult> {
  const session = await requireAdminAction();
  const parsed = themeEditorSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ||
        "Check the theme values and try again.",
    };
  }

  const { data: saved, error } = await session.supabase
    .from("themes")
    .update({
      name: parsed.data.name,
      is_preset: false,
      default_mode: parsed.data.default_mode,
      light_tokens: parsed.data.light_tokens,
      dark_tokens: parsed.data.dark_tokens,
      typography: parsed.data.typography,
      layout_tokens: parsed.data.layout_tokens,
    })
    .eq("slug", "default")
    .eq("stage", "draft")
    .select("id")
    .maybeSingle();
  if (error || !saved) {
    console.error("[admin/appearance] Could not save draft theme", {
      code: error?.code,
    });
    return {
      success: false,
      error: "The draft theme could not be saved. Refresh and try again.",
    };
  }

  const warning = await writeAppearanceAudit(session, {
    action: "update_draft_theme",
    entityType: "themes",
    entityId: saved.id,
    summary: `Updated the draft theme "${parsed.data.name}".`,
    diff: { stage: "draft", ...parsed.data },
  });
  revalidateDraftAppearance();
  return { success: true, ...(warning ? { warning } : {}) };
}

export async function saveDraftSiteSettings(
  input: unknown
): Promise<AppearanceActionResult> {
  const session = await requireAdminAction();
  const parsed = siteSettingsEditorSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error:
        parsed.error.issues[0]?.message ||
        "Check the site settings and try again.",
    };
  }

  const mediaError = await validatePublicImages(session, [
    parsed.data.favicon_media_id,
    parsed.data.og_image_media_id,
  ]);
  if (mediaError) return { success: false, error: mediaError };

  const { data: saved, error } = await session.supabase
    .from("site_settings")
    .update({
      site_title: parsed.data.site_title,
      site_description: parsed.data.site_description,
      favicon_media_id: parsed.data.favicon_media_id,
      og_image_media_id: parsed.data.og_image_media_id,
      footer_text: parsed.data.footer_text || null,
      seo_metadata: parsed.data.seo_metadata,
    })
    .eq("stage", "draft")
    .select("id")
    .maybeSingle();
  if (error || !saved) {
    console.error("[admin/appearance] Could not save draft site settings", {
      code: error?.code,
    });
    return {
      success: false,
      error: "Draft site settings could not be saved. Refresh and try again.",
    };
  }

  const warning = await writeAppearanceAudit(session, {
    action: "update_draft_site_settings",
    entityType: "site_settings",
    entityId: saved.id,
    summary: "Updated draft site settings and SEO metadata.",
    diff: {
      stage: "draft",
      ...parsed.data,
      footer_text: parsed.data.footer_text || null,
    },
  });
  revalidateDraftAppearance();
  return { success: true, ...(warning ? { warning } : {}) };
}

export async function publishDraftAppearance(
  input: unknown = {}
): Promise<AppearanceActionResult> {
  const session = await requireAdminAction();
  if (!emptyActionSchema.safeParse(input).success) {
    return { success: false, error: "The publish request is invalid." };
  }

  const [
    { data: draftTheme, error: themeLoadError },
    { data: draftSettings, error: settingsLoadError },
  ] = await Promise.all([
    session.supabase
      .from("themes")
      .select("*")
      .eq("slug", "default")
      .eq("stage", "draft")
      .maybeSingle(),
    session.supabase
      .from("site_settings")
      .select("*")
      .eq("stage", "draft")
      .maybeSingle(),
  ]);
  if (themeLoadError || settingsLoadError || !draftTheme || !draftSettings) {
    console.error("[admin/appearance] Could not load drafts before publishing", {
      themeCode: themeLoadError?.code,
      settingsCode: settingsLoadError?.code,
    });
    return {
      success: false,
      error: "Draft appearance could not be loaded. Refresh and try again.",
    };
  }

  const parsedTheme = parseThemeRow(draftTheme);
  const parsedSettings = parseSiteSettingsRow(draftSettings);
  if (!parsedTheme.success || !parsedSettings.success) {
    console.error("[admin/appearance] Draft values failed publish validation", {
      themeIssues: parsedTheme.success
        ? 0
        : parsedTheme.error.issues.length,
      settingsIssues: parsedSettings.success
        ? 0
        : parsedSettings.error.issues.length,
    });
    return {
      success: false,
      error: "Draft appearance contains invalid values. Review and save the drafts before publishing.",
    };
  }

  const mediaError = await validatePublicImages(session, [
    parsedSettings.data.favicon_media_id,
    parsedSettings.data.og_image_media_id,
  ]);
  if (mediaError) return { success: false, error: mediaError };

  const { error: themeError } = await session.supabase.rpc("publish_theme", {
    p_slug: "default",
  });
  if (themeError) {
    console.error("[admin/appearance] Could not publish draft theme", {
      code: themeError.code,
    });
    return {
      success: false,
      error: "The draft theme could not be published. Please try again.",
    };
  }

  const { error: settingsError } = await session.supabase.rpc(
    "publish_site_config"
  );
  if (settingsError) {
    console.error("[admin/appearance] Could not publish draft site settings", {
      code: settingsError.code,
    });
    const warning = await writeAppearanceAudit(session, {
      action: "publish_theme",
      entityType: "themes",
      summary: "Published the draft theme; draft site settings were not published.",
      diff: { stage: "published", site_settings_publish_failed: true },
    });
    revalidatePublishedAppearance();
    return {
      success: false,
      error: warning
        ? `The theme was published, but site settings were not. ${warning}`
        : "The theme was published, but site settings were not. Check the draft settings and try again.",
    };
  }

  const themeWarning = await writeAppearanceAudit(session, {
    action: "publish_theme",
    entityType: "themes",
    summary: "Published the draft theme.",
    diff: { stage: "published", slug: "default" },
  });
  const settingsWarning = await writeAppearanceAudit(session, {
    action: "publish_site_config",
    entityType: "site_settings",
    summary: "Published draft site settings and SEO metadata.",
    diff: { stage: "published" },
  });
  revalidatePublishedAppearance();
  const warning = themeWarning ?? settingsWarning;
  return { success: true, ...(warning ? { warning } : {}) };
}

export async function revertDraftAppearance(
  input: unknown = {}
): Promise<AppearanceActionResult> {
  const session = await requireAdminAction();
  if (!emptyActionSchema.safeParse(input).success) {
    return { success: false, error: "The revert request is invalid." };
  }

  const [
    { data: currentTheme, error: currentThemeError },
    { data: publishedTheme, error: publishedThemeError },
    { data: currentSettings, error: currentSettingsError },
    { data: publishedSettings, error: publishedSettingsError },
  ] = await Promise.all([
    session.supabase
      .from("themes")
      .select("*")
      .eq("slug", "default")
      .eq("stage", "draft")
      .maybeSingle(),
    session.supabase
      .from("themes")
      .select("*")
      .eq("slug", "default")
      .eq("stage", "published")
      .maybeSingle(),
    session.supabase
      .from("site_settings")
      .select("*")
      .eq("stage", "draft")
      .maybeSingle(),
    session.supabase
      .from("site_settings")
      .select("*")
      .eq("stage", "published")
      .maybeSingle(),
  ]);

  if (
    currentThemeError ||
    publishedThemeError ||
    currentSettingsError ||
    publishedSettingsError ||
    !currentTheme ||
    !publishedTheme ||
    !currentSettings ||
    !publishedSettings
  ) {
    console.error("[admin/appearance] Could not load versions to revert", {
      currentThemeCode: currentThemeError?.code,
      publishedThemeCode: publishedThemeError?.code,
      currentSettingsCode: currentSettingsError?.code,
      publishedSettingsCode: publishedSettingsError?.code,
    });
    return {
      success: false,
      error: "Draft and published appearance versions could not be loaded.",
    };
  }

  const parsedCurrentTheme = parseThemeRow(currentTheme);
  const parsedPublishedTheme = parseThemeRow(publishedTheme);
  const parsedPublishedSettings = parseSiteSettingsRow(publishedSettings);
  if (
    !parsedCurrentTheme.success ||
    !parsedPublishedTheme.success ||
    !parsedPublishedSettings.success
  ) {
    console.error("[admin/appearance] Versions failed revert validation", {
      currentThemeValid: parsedCurrentTheme.success,
      publishedThemeValid: parsedPublishedTheme.success,
      publishedSettingsValid: parsedPublishedSettings.success,
    });
    return {
      success: false,
      error: "The published version contains invalid values and cannot be restored.",
    };
  }
  const mediaError = await validatePublicImages(session, [
    parsedPublishedSettings.data.favicon_media_id,
    parsedPublishedSettings.data.og_image_media_id,
  ]);
  if (mediaError) return { success: false, error: mediaError };

  const { data: revertedTheme, error: themeError } = await session.supabase
    .from("themes")
    .update({
      name: parsedPublishedTheme.data.name,
      is_preset: publishedTheme.is_preset,
      default_mode: parsedPublishedTheme.data.default_mode,
      light_tokens: parsedPublishedTheme.data.light_tokens,
      dark_tokens: parsedPublishedTheme.data.dark_tokens,
      typography: parsedPublishedTheme.data.typography,
      layout_tokens: parsedPublishedTheme.data.layout_tokens,
    })
    .eq("slug", "default")
    .eq("stage", "draft")
    .select("id")
    .maybeSingle();
  if (themeError || !revertedTheme) {
    console.error("[admin/appearance] Could not revert draft theme", {
      code: themeError?.code,
    });
    return {
      success: false,
      error: "The draft theme could not be reverted. Refresh and try again.",
    };
  }

  const { data: revertedSettings, error: settingsError } = await session.supabase
    .from("site_settings")
    .update({
      site_title: parsedPublishedSettings.data.site_title,
      site_description: parsedPublishedSettings.data.site_description,
      favicon_media_id: parsedPublishedSettings.data.favicon_media_id,
      og_image_media_id: parsedPublishedSettings.data.og_image_media_id,
      active_theme_slug: publishedSettings.active_theme_slug,
      footer_text: parsedPublishedSettings.data.footer_text || null,
      github_username: publishedSettings.github_username,
      analytics_enabled: publishedSettings.analytics_enabled,
      contact_enabled: publishedSettings.contact_enabled,
      seo_metadata: parsedPublishedSettings.data.seo_metadata,
    })
    .eq("stage", "draft")
    .select("id")
    .maybeSingle();
  if (settingsError || !revertedSettings) {
    console.error("[admin/appearance] Could not revert draft site settings", {
      code: settingsError?.code,
    });
    const { error: rollbackError } = await session.supabase
      .from("themes")
      .update({
        name: currentTheme.name,
        is_preset: currentTheme.is_preset,
        default_mode: currentTheme.default_mode,
        light_tokens: currentTheme.light_tokens,
        dark_tokens: currentTheme.dark_tokens,
        typography: currentTheme.typography,
        layout_tokens: currentTheme.layout_tokens,
      })
      .eq("slug", "default")
      .eq("stage", "draft");
    if (rollbackError) {
      console.error("[admin/appearance] Draft theme rollback failed", {
        code: rollbackError.code,
      });
      await writeAppearanceAudit(session, {
        action: "revert_draft_theme_partial",
        entityType: "themes",
        entityId: currentTheme.id,
        summary: "Partially reverted the draft theme; site settings remain unchanged.",
        diff: { stage: "draft", rollback_failed: true },
      });
      revalidateDraftAppearance();
    }
    return {
      success: false,
      error: rollbackError
        ? "Site settings could not be reverted and the theme draft could not be restored. Refresh and inspect both drafts."
        : "Draft site settings could not be reverted; the previous theme draft was restored.",
    };
  }

  const themeWarning = await writeAppearanceAudit(session, {
    action: "revert_draft_theme",
    entityType: "themes",
    entityId: currentTheme.id,
    summary: "Reverted the draft theme to its published version.",
    diff: { stage: "draft", reverted_from: "published" },
  });
  const settingsWarning = await writeAppearanceAudit(session, {
    action: "revert_draft_site_settings",
    entityType: "site_settings",
    entityId: currentSettings.id,
    summary: "Reverted draft site settings to their published version.",
    diff: { stage: "draft", reverted_from: "published" },
  });
  revalidateDraftAppearance();
  const warning = themeWarning ?? settingsWarning;
  return { success: true, ...(warning ? { warning } : {}) };
}
