import "server-only";
import { cache } from "react";
import { connection } from "next/server";
import { createPublicClient } from "@/lib/supabase/public";
import type { Tables } from "@/lib/supabase/types";

type SiteSection = Tables<"site_sections">;
type Project = Tables<"projects">;
type MediaAsset = Tables<"media_assets">;
type Profile = Tables<"profiles">;
type Theme = Tables<"themes">;

export type PublicMedia = Pick<
  MediaAsset,
  "alt_text" | "height" | "id" | "storage_bucket" | "storage_path" | "width"
> & { publicUrl: string };

export type PortfolioProject = Project & { cover: PublicMedia | null };
export type PortfolioProfile = Profile & { avatar: PublicMedia | null };
export type PortfolioAchievement = Tables<"achievements"> & {
  certificate: PublicMedia | null;
};

export interface PortfolioData {
  sections: SiteSection[];
  settings: Tables<"site_settings"> | null;
  theme: Theme | null;
  profile: PortfolioProfile | null;
  projects: PortfolioProject[];
  skillCategories: Tables<"skill_categories">[];
  skills: Tables<"skills">[];
  education: Tables<"education">[];
  experience: Tables<"experience">[];
  achievements: PortfolioAchievement[];
  currentlyExploring: Tables<"currently_exploring">[];
  socialLinks: Tables<"social_links">[];
  resumeAvailable: boolean;
}

export interface ProjectDetail {
  project: Project;
  gallery: Array<
    Tables<"project_media"> & {
      media: PublicMedia | null;
    }
  >;
  cover: PublicMedia | null;
}

function requireQuerySuccess(
  entity: string,
  error: { code?: string; message: string } | null
): void {
  if (!error) return;
  console.error(`[portfolio] Failed to load published ${entity}`, {
    code: error.code,
  });
  throw new Error(`Could not load published ${entity}.`);
}

async function getPublicMedia(
  ids: Array<string | null | undefined>,
  client: ReturnType<typeof createPublicClient>
): Promise<Map<string, PublicMedia>> {
  const uniqueIds = [...new Set(ids.filter((id): id is string => Boolean(id)))];
  if (uniqueIds.length === 0) return new Map();

  const { data, error } = await client
    .from("media_assets")
    .select("id, alt_text, height, storage_bucket, storage_path, width")
    .in("id", uniqueIds)
    .eq("is_public", true)
    .eq("storage_bucket", "portfolio-public");
  requireQuerySuccess("public media", error);

  const media = new Map<string, PublicMedia>();
  for (const asset of data ?? []) {
    const { data: publicUrl } = client.storage
      .from(asset.storage_bucket)
      .getPublicUrl(asset.storage_path);
    media.set(asset.id, { ...asset, publicUrl: publicUrl.publicUrl });
  }
  return media;
}

export const getPublishedSiteSettings = cache(async () => {
  await connection();
  const client = createPublicClient();
  const { data, error } = await client
    .from("site_settings")
    .select("*")
    .eq("stage", "published")
    .maybeSingle();
  requireQuerySuccess("site settings", error);
  return data;
});

export const getPublishedSiteMetadataImages = cache(async () => {
  const settings = await getPublishedSiteSettings();
  const ids = [
    settings?.favicon_media_id,
    settings?.og_image_media_id,
  ].filter((id): id is string => Boolean(id));
  if (ids.length === 0) {
    return { faviconUrl: null, socialImageUrl: null };
  }

  const client = createPublicClient();
  const { data, error } = await client
    .from("media_assets")
    .select("id, storage_bucket, storage_path")
    .in("id", ids)
    .eq("is_public", true)
    .eq("storage_bucket", "portfolio-public")
    .like("mime_type", "image/%")
    .neq("mime_type", "image/svg+xml");
  requireQuerySuccess("site metadata images", error);

  const urls = new Map(
    (data ?? []).map((asset) => [
      asset.id,
      client.storage
        .from(asset.storage_bucket)
        .getPublicUrl(asset.storage_path).data.publicUrl,
    ])
  );
  return {
    faviconUrl: settings?.favicon_media_id
      ? (urls.get(settings.favicon_media_id) ?? null)
      : null,
    socialImageUrl: settings?.og_image_media_id
      ? (urls.get(settings.og_image_media_id) ?? null)
      : null,
  };
});

export const getPublishedTheme = cache(async () => {
  await connection();
  const client = createPublicClient();
  const settings = await getPublishedSiteSettings();
  const { data, error } = await client
    .from("themes")
    .select("*")
    .eq("stage", "published")
    .eq("slug", settings?.active_theme_slug ?? "default")
    .maybeSingle();
  requireQuerySuccess("active theme", error);
  return data;
});

export const getPublishedPortfolio = cache(
  async (): Promise<PortfolioData> => {
    await connection();
    const client = createPublicClient();
    const settings = await getPublishedSiteSettings();

    const [
      sectionsResult,
      profileResult,
      projectsResult,
      categoriesResult,
      skillsResult,
      educationResult,
      experienceResult,
      achievementsResult,
      exploringResult,
      socialLinksResult,
      resumeResult,
    ] = await Promise.all([
      client
        .from("site_sections")
        .select("*")
        .eq("stage", "published")
        .eq("is_enabled", true)
        .order("display_order", { ascending: true }),
      client
        .from("profiles")
        .select("*")
        .eq("stage", "published")
        .maybeSingle(),
      client
        .from("projects")
        .select("*")
        .eq("status", "published")
        .order("display_order", { ascending: true })
        .limit(100),
      client
        .from("skill_categories")
        .select("*")
        .eq("status", "published")
        .order("display_order", { ascending: true })
        .limit(100),
      client
        .from("skills")
        .select("*")
        .eq("status", "published")
        .order("display_order", { ascending: true })
        .limit(200),
      client
        .from("education")
        .select("*")
        .eq("status", "published")
        .order("display_order", { ascending: true })
        .limit(100),
      client
        .from("experience")
        .select("*")
        .eq("status", "published")
        .order("display_order", { ascending: true })
        .limit(100),
      client
        .from("achievements")
        .select("*")
        .eq("status", "published")
        .order("display_order", { ascending: true })
        .limit(100),
      client
        .from("currently_exploring")
        .select("*")
        .eq("status", "published")
        .order("display_order", { ascending: true })
        .limit(100),
      client
        .from("social_links")
        .select("*")
        .eq("status", "published")
        .order("display_order", { ascending: true })
        .limit(100),
      client
        .from("resume_assets")
        .select("id")
        .eq("status", "published")
        .eq("is_active", true)
        .maybeSingle(),
    ]);

    requireQuerySuccess("site sections", sectionsResult.error);
    requireQuerySuccess("profile", profileResult.error);
    requireQuerySuccess("projects", projectsResult.error);
    requireQuerySuccess("skill categories", categoriesResult.error);
    requireQuerySuccess("skills", skillsResult.error);
    requireQuerySuccess("education", educationResult.error);
    requireQuerySuccess("experience", experienceResult.error);
    requireQuerySuccess("achievements", achievementsResult.error);
    requireQuerySuccess("currently exploring items", exploringResult.error);
    requireQuerySuccess("social links", socialLinksResult.error);
    requireQuerySuccess("active resume", resumeResult.error);

    const categories = categoriesResult.data ?? [];
    const publishedCategoryIds = new Set(categories.map(({ id }) => id));
    const skills = (skillsResult.data ?? []).filter(({ category_id }) =>
      publishedCategoryIds.has(category_id)
    );
    const projects = projectsResult.data ?? [];
    const achievements = achievementsResult.data ?? [];
    const profile = profileResult.data;
    const themeSlug = settings?.active_theme_slug ?? "default";

    const [themeResult, media] = await Promise.all([
      client
        .from("themes")
        .select("*")
        .eq("stage", "published")
        .eq("slug", themeSlug)
        .maybeSingle(),
      getPublicMedia(
        [
          profile?.avatar_media_id,
          ...projects.map(({ cover_media_id }) => cover_media_id),
          ...achievements.map(({ certificate_media_id }) => certificate_media_id),
        ],
        client
      ),
    ]);
    requireQuerySuccess("active theme", themeResult.error);

    return {
      sections: sectionsResult.data ?? [],
      settings,
      theme: themeResult.data,
      profile: profile
        ? {
            ...profile,
            avatar: profile.avatar_media_id
              ? (media.get(profile.avatar_media_id) ?? null)
              : null,
          }
        : null,
      projects: projects.map((project) => ({
        ...project,
        cover: project.cover_media_id
          ? (media.get(project.cover_media_id) ?? null)
          : null,
      })),
      skillCategories: categories,
      skills,
      education: educationResult.data ?? [],
      experience: experienceResult.data ?? [],
      achievements: achievements.map((achievement) => ({
        ...achievement,
        certificate: achievement.certificate_media_id
          ? (media.get(achievement.certificate_media_id) ?? null)
          : null,
      })),
      currentlyExploring: exploringResult.data ?? [],
      socialLinks: socialLinksResult.data ?? [],
      resumeAvailable: Boolean(resumeResult.data),
    };
  }
);

export const getPublishedProject = cache(
  async (slug: string): Promise<ProjectDetail | null> => {
    await connection();
    const client = createPublicClient();
    const { data: project, error: projectError } = await client
      .from("projects")
      .select("*")
      .eq("slug", slug)
      .eq("status", "published")
      .maybeSingle();
    requireQuerySuccess("project", projectError);
    if (!project) return null;

    const { data: galleryRows, error: galleryError } = await client
      .from("project_media")
      .select("*")
      .eq("project_id", project.id)
      .order("display_order", { ascending: true });
    requireQuerySuccess("project gallery", galleryError);

    const galleryMedia = await getPublicMedia(
      (galleryRows ?? []).map(({ media_asset_id }) => media_asset_id),
      client
    );
    const coverMedia = await getPublicMedia([project.cover_media_id], client);

    return {
      project,
      gallery: (galleryRows ?? []).map((item) => ({
        ...item,
        media: galleryMedia.get(item.media_asset_id) ?? null,
      })),
      cover: project.cover_media_id
        ? (coverMedia.get(project.cover_media_id) ?? null)
        : null,
    };
  }
);
