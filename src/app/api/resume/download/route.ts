import { createAdminClient } from "@/lib/supabase/admin";
import { connection } from "next/server";

export async function GET() {
  await connection();
  const supabase = createAdminClient();
  const { data: resume, error: resumeError } = await supabase
    .from("resume_assets")
    .select("id, media_asset_id")
    .eq("status", "published")
    .eq("is_active", true)
    .maybeSingle();
  if (resumeError) {
    console.error("[api/resume] Could not load active resume", {
      code: resumeError.code,
    });
    return Response.json(
      { error: "The resume is temporarily unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
  if (!resume) {
    return Response.json(
      { error: "No published resume is available." },
      { status: 404, headers: { "Cache-Control": "no-store" } }
    );
  }

  const { data: asset, error: assetError } = await supabase
    .from("media_assets")
    .select("storage_bucket, storage_path, file_name, mime_type, category, is_public")
    .eq("id", resume.media_asset_id)
    .maybeSingle();
  if (assetError || !asset) {
    console.error("[api/resume] Could not load resume file metadata", {
      code: assetError?.code,
    });
    return Response.json(
      { error: "The resume is temporarily unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
  if (
    asset.storage_bucket !== "portfolio-private" ||
    asset.mime_type !== "application/pdf" ||
    asset.category !== "resume" ||
    asset.is_public
  ) {
    console.error("[api/resume] Active resume metadata is invalid", {
      resumeId: resume.id,
    });
    return Response.json(
      { error: "The resume is temporarily unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  const { data: signed, error: signedUrlError } = await supabase.storage
    .from("portfolio-private")
    .createSignedUrl(asset.storage_path, 60, { download: asset.file_name });
  if (signedUrlError) {
    console.error("[api/resume] Could not sign active resume", {
      code: signedUrlError.name,
    });
    return Response.json(
      { error: "The resume is temporarily unavailable." },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  return new Response(null, {
    status: 302,
    headers: {
      Location: signed.signedUrl,
      "Cache-Control": "no-store, max-age=0",
      "Referrer-Policy": "no-referrer",
    },
  });
}
