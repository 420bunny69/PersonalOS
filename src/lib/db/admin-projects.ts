import "server-only";

import { createClient } from "@/lib/supabase/server";
import type { AdminProjectImage } from "@/components/admin/projects/project-form";
import type { Tables } from "@/lib/supabase/types";

export type AdminProject = Tables<"projects">;

export async function getAdminProjects(): Promise<AdminProject[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("projects")
    .select("*")
    .order("display_order", { ascending: true })
    .order("created_at", { ascending: false });
  if (error) {
    console.error("[admin/projects] Could not load projects", {
      code: error.code,
    });
    throw new Error("Projects could not be loaded. Refresh and try again.");
  }
  return data;
}

export async function getAdminProjectWithImages(id: string): Promise<{
  project: AdminProject;
  images: AdminProjectImage[];
} | null> {
  const supabase = await createClient();
  const { data: project, error: projectError } = await supabase
    .from("projects")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  if (projectError) {
    console.error("[admin/projects] Could not load project", {
      code: projectError.code,
    });
    throw new Error("This project could not be loaded. Refresh and try again.");
  }
  if (!project) return null;

  const { data: rows, error: mediaError } = await supabase
    .from("project_media")
    .select(
      "id, alt_text, display_order, media_asset_id, media_assets!inner(id, file_name, storage_bucket, storage_path, alt_text)"
    )
    .eq("project_id", project.id)
    .order("display_order", { ascending: true });
  if (mediaError) {
    console.error("[admin/projects] Could not load project images", {
      code: mediaError.code,
    });
    throw new Error("Project images could not be loaded. Refresh and try again.");
  }

  const images: AdminProjectImage[] = [];
  for (const row of rows ?? []) {
    const asset = row.media_assets;
    let url: string;
    if (asset.storage_bucket === "portfolio-public") {
      url = supabase.storage
        .from("portfolio-public")
        .getPublicUrl(asset.storage_path).data.publicUrl;
    } else if (asset.storage_bucket === "portfolio-private") {
      const { data, error } = await supabase.storage
        .from("portfolio-private")
        .createSignedUrl(asset.storage_path, 3600);
      if (error) {
        console.error("[admin/projects] Could not sign project image", {
          code: error.name,
        });
        throw new Error(
          "A project image could not be previewed. Refresh and try again."
        );
      }
      url = data.signedUrl;
    } else {
      throw new Error("A project image uses an unsupported storage location.");
    }

    images.push({
      id: row.media_asset_id,
      url,
      altText: row.alt_text ?? asset.alt_text,
      fileName: asset.file_name,
      isCover: project.cover_media_id === row.media_asset_id,
      displayOrder: row.display_order,
    });
  }

  return { project, images };
}
