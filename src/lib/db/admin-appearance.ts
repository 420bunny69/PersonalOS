import "server-only";

import { createClient } from "@/lib/supabase/server";

export async function getAdminAppearance() {
  const supabase = await createClient();
  const [
    { data: draftTheme, error: draftThemeError },
    { data: publishedTheme, error: publishedThemeError },
    { data: draftSettings, error: draftSettingsError },
    { data: publishedSettings, error: publishedSettingsError },
    { data: mediaAssets, error: mediaError },
  ] = await Promise.all([
    supabase
      .from("themes")
      .select("*")
      .eq("slug", "default")
      .eq("stage", "draft")
      .maybeSingle(),
    supabase
      .from("themes")
      .select("*")
      .eq("slug", "default")
      .eq("stage", "published")
      .maybeSingle(),
    supabase
      .from("site_settings")
      .select("*")
      .eq("stage", "draft")
      .maybeSingle(),
    supabase
      .from("site_settings")
      .select("*")
      .eq("stage", "published")
      .maybeSingle(),
    supabase
      .from("media_assets")
      .select("id, file_name, mime_type, storage_bucket, storage_path")
      .eq("is_public", true)
      .eq("storage_bucket", "portfolio-public")
      .like("mime_type", "image/%")
      .order("file_name", { ascending: true })
      .limit(200),
  ]);

  if (
    draftThemeError ||
    publishedThemeError ||
    draftSettingsError ||
    publishedSettingsError ||
    mediaError
  ) {
    console.error("[admin/appearance] Could not load appearance settings", {
      draftThemeCode: draftThemeError?.code,
      publishedThemeCode: publishedThemeError?.code,
      draftSettingsCode: draftSettingsError?.code,
      publishedSettingsCode: publishedSettingsError?.code,
      mediaCode: mediaError?.code,
    });
    throw new Error("Appearance settings could not be loaded. Refresh and try again.");
  }

  const mediaChoices = (mediaAssets ?? [])
    .filter((asset) => asset.mime_type !== "image/svg+xml")
    .map((asset) => ({
      id: asset.id,
      fileName: asset.file_name,
      publicUrl: supabase.storage
        .from("portfolio-public")
        .getPublicUrl(asset.storage_path).data.publicUrl,
    }));

  return {
    draftTheme,
    publishedTheme,
    draftSettings,
    publishedSettings,
    mediaChoices,
  };
}
