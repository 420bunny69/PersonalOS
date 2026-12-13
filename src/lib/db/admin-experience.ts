import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { Tables } from "@/lib/supabase/types";

export type AdminCertificateImage = {
  id: string;
  url: string;
  fileName: string;
  altText: string | null;
};

export type AdminAchievement = Tables<"achievements"> & {
  certificate: AdminCertificateImage | null;
};

export async function getAdminExperienceContent() {
  const supabase = await createClient();
  const [
    { data: education, error: educationError },
    { data: experience, error: experienceError },
    { data: achievements, error: achievementsError },
    { data: currentlyExploring, error: exploringError },
  ] = await Promise.all([
    supabase
      .from("education")
      .select("*")
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: false }),
    supabase
      .from("experience")
      .select("*")
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: false }),
    supabase
      .from("achievements")
      .select("*")
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: false }),
    supabase
      .from("currently_exploring")
      .select("*")
      .order("display_order", { ascending: true })
      .order("created_at", { ascending: false }),
  ]);
  if (educationError || experienceError || achievementsError || exploringError) {
    console.error("[admin/experience] Could not load content", {
      educationCode: educationError?.code,
      experienceCode: experienceError?.code,
      achievementCode: achievementsError?.code,
      exploringCode: exploringError?.code,
    });
    throw new Error("Education and activity content could not be loaded. Refresh and try again.");
  }

  const achievementRows = achievements ?? [];
  const certificateIds = [
    ...new Set(
      achievementRows
        .map(({ certificate_media_id }) => certificate_media_id)
        .filter((id): id is string => Boolean(id))
    ),
  ];
  const assetsResult =
    certificateIds.length > 0
      ? await supabase
          .from("media_assets")
          .select("id, storage_bucket, storage_path, file_name, alt_text")
          .in("id", certificateIds)
      : { data: [], error: null };
  if (assetsResult.error) {
    console.error("[admin/experience] Could not load certificate images", {
      code: assetsResult.error.code,
    });
    throw new Error("Certificate images could not be loaded. Refresh and try again.");
  }

  const certificates = new Map<string, AdminCertificateImage>();
  for (const asset of assetsResult.data ?? []) {
    if (asset.storage_bucket === "portfolio-public") {
      const { data } = supabase.storage
        .from("portfolio-public")
        .getPublicUrl(asset.storage_path);
      certificates.set(asset.id, {
        id: asset.id,
        url: data.publicUrl,
        fileName: asset.file_name,
        altText: asset.alt_text,
      });
    } else if (asset.storage_bucket === "portfolio-private") {
      const { data, error } = await supabase.storage
        .from("portfolio-private")
        .createSignedUrl(asset.storage_path, 3600);
      if (error) {
        console.error("[admin/experience] Could not sign certificate image", {
          code: error.name,
        });
        throw new Error("A certificate image could not be previewed. Refresh and try again.");
      }
      certificates.set(asset.id, {
        id: asset.id,
        url: data.signedUrl,
        fileName: asset.file_name,
        altText: asset.alt_text,
      });
    } else {
      throw new Error("A certificate image uses an unsupported storage location.");
    }
  }

  return {
    education: education ?? [],
    experience: experience ?? [],
    achievements: achievementRows.map((achievement) => ({
      ...achievement,
      certificate: achievement.certificate_media_id
        ? (certificates.get(achievement.certificate_media_id) ?? null)
        : null,
    })),
    currentlyExploring: currentlyExploring ?? [],
  };
}
