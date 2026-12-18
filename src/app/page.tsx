import { Suspense } from "react";
import type { Metadata } from "next";
import { SectionRenderer } from "@/components/section-renderer";
import {
  getPublishedPortfolio,
  getPublishedSiteMetadataImages,
  getPublishedSiteSettings,
} from "@/lib/db/portfolio";
import { getThemeStyle } from "@/lib/sections/theme";

export async function generateMetadata(): Promise<Metadata> {
  const [settings, images] = await Promise.all([
    getPublishedSiteSettings(),
    getPublishedSiteMetadataImages(),
  ]);
  const title = settings?.site_title || "PersonalOS";
  const description =
    settings?.site_description ||
    "A personal portfolio showcasing projects, skills, and experience.";
  const seo =
    typeof settings?.seo_metadata === "object" &&
    settings.seo_metadata !== null &&
    !Array.isArray(settings.seo_metadata)
      ? settings.seo_metadata
      : {};
  const keywords = Array.isArray(seo.keywords)
    ? seo.keywords.filter(
        (keyword): keyword is string => typeof keyword === "string"
      )
    : undefined;
  const canonicalUrl =
    typeof seo.canonical_url === "string" &&
    isHttpsUrl(seo.canonical_url)
      ? seo.canonical_url
      : undefined;
  const socialImages = images.socialImageUrl
    ? [images.socialImageUrl]
    : undefined;

  return {
    title,
    description,
    ...(keywords ? { keywords } : {}),
    ...(canonicalUrl ? { alternates: { canonical: canonicalUrl } } : {}),
    ...(images.faviconUrl ? { icons: { icon: images.faviconUrl } } : {}),
    robots: { index: seo.no_index !== true, follow: true },
    openGraph: {
      title,
      description,
      type: "website",
      ...(socialImages ? { images: socialImages } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      ...(socialImages ? { images: socialImages } : {}),
    },
  };
}

function isHttpsUrl(value: string): boolean {
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

function PortfolioLoading() {
  return (
    <div
      aria-label="Loading portfolio"
      className="mx-auto grid min-h-[50vh] w-full max-w-7xl animate-pulse gap-6 px-5 py-16 sm:px-8 lg:grid-cols-2 lg:items-center lg:px-12"
      role="status"
    >
      <div>
        <div className="h-4 w-40 rounded bg-muted" />
        <div className="mt-6 h-12 max-w-xl rounded bg-muted sm:h-16" />
        <div className="mt-4 h-6 max-w-md rounded bg-muted" />
        <div className="mt-3 h-4 max-w-lg rounded bg-muted" />
      </div>
      <div className="aspect-[4/5] max-w-sm rounded-3xl bg-muted lg:justify-self-end" />
      <span className="sr-only">Loading published portfolio…</span>
    </div>
  );
}

async function PublishedHome() {
  const data = await getPublishedPortfolio();
  const siteTitle =
    data.settings?.site_title || data.profile?.full_name || "PersonalOS";
  const themeMode =
    data.theme?.default_mode === "light" || data.theme?.default_mode === "dark"
      ? data.theme.default_mode
      : "system";
  const enabledSections = data.sections.filter(
    (section) => section.stage === "published" && section.is_enabled
  );

  return (
    <main
      className={`portfolio-theme ${themeMode === "dark" ? "dark " : ""}min-h-screen bg-background text-foreground`}
      data-theme-mode={themeMode}
      style={getThemeStyle(data.theme)}
    >
      <header className="sticky top-0 z-30 border-b border-border/70 bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex min-h-16 w-full max-w-7xl items-center justify-between gap-5 px-5 sm:px-8 lg:px-12">
          <a
            className="max-w-[45%] truncate text-sm font-bold tracking-tight text-foreground sm:max-w-none sm:text-base"
            href="#top"
          >
            {siteTitle}
          </a>
          <nav aria-label="Portfolio sections" className="min-w-0">
            <ul className="flex max-w-[55vw] gap-4 overflow-x-auto py-2 text-xs text-muted-foreground sm:max-w-none sm:gap-6 sm:text-sm">
              {enabledSections
                .filter((section) => section.section_key !== "hero")
                .map((section) => (
                  <li className="shrink-0" key={section.id}>
                    <a
                      className="transition hover:text-foreground"
                      href={`#${encodeURIComponent(section.section_key)}`}
                    >
                      {section.title}
                    </a>
                  </li>
                ))}
            </ul>
          </nav>
        </div>
      </header>
      <div id="top">
        <SectionRenderer data={data} />
      </div>
      <footer className="border-t border-border bg-background">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-2 px-5 py-7 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-12">
          <span>
            {data.settings?.footer_text ||
              `© ${new Date().getFullYear()} ${siteTitle}`}
          </span>
          <a className="hover:text-foreground" href="#top">
            Back to top ↑
          </a>
        </div>
      </footer>
    </main>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<PortfolioLoading />}>
      <PublishedHome />
    </Suspense>
  );
}
