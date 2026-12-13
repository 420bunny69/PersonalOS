import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/lib/supabase/types";

export type AdminResume = Tables<"resume_assets"> & {
  fileName: string;
  fileSizeBytes: number;
  signedUrl: string;
};

export async function getAdminResumes(): Promise<AdminResume[]> {
  const supabase = await createClient();
  const { data: resumes, error } = await supabase
    .from("resume_assets")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) {
    console.error("[admin/resume] Could not load resume versions", {
      code: error.code,
    });
    throw new Error("Resume versions could not be loaded. Refresh and try again.");
  }
  if (!resumes?.length) return [];

  const mediaIds = [...new Set(resumes.map(({ media_asset_id }) => media_asset_id))];
  const { data: assets, error: assetsError } = await supabase
    .from("media_assets")
    .select("id, storage_bucket, storage_path, file_name, mime_type, size_bytes, category")
    .in("id", mediaIds);
  if (assetsError) {
    console.error("[admin/resume] Could not load resume file details", {
      code: assetsError.code,
    });
    throw new Error("Resume file details could not be loaded. Refresh and try again.");
  }

  const assetById = new Map((assets ?? []).map((asset) => [asset.id, asset]));
  const result: AdminResume[] = [];
  for (const resume of resumes) {
    const asset = assetById.get(resume.media_asset_id);
    if (
      !asset ||
      asset.storage_bucket !== "portfolio-private" ||
      asset.mime_type !== "application/pdf" ||
      asset.category !== "resume"
    ) {
      throw new Error("A resume version has invalid private file metadata.");
    }
    const { data, error: signedUrlError } = await supabase.storage
      .from("portfolio-private")
      .createSignedUrl(asset.storage_path, 3600, { download: asset.file_name });
    if (signedUrlError) {
      console.error("[admin/resume] Could not sign resume preview", {
        code: signedUrlError.name,
      });
      throw new Error("A resume file could not be previewed. Refresh and try again.");
    }
    result.push({
      ...resume,
      fileName: asset.file_name,
      fileSizeBytes: asset.size_bytes,
      signedUrl: data.signedUrl,
    });
  }
  return result;
}
