import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SectionRenderer } from "@/components/section-renderer";
import type { PortfolioData } from "@/lib/db/portfolio";
import type { Tables } from "@/lib/supabase/types";

const emptyPortfolio: PortfolioData = {
  sections: [],
  settings: null,
  theme: null,
  profile: null,
  projects: [],
  skillCategories: [],
  skills: [],
  education: [],
  experience: [],
  achievements: [],
  currentlyExploring: [],
  socialLinks: [],
  resumeAvailable: false,
};

function section(
  values: Partial<Tables<"site_sections">> &
    Pick<Tables<"site_sections">, "section_key" | "title" | "display_order">
): Tables<"site_sections"> {
  return {
    id: values.id ?? values.section_key,
    section_key: values.section_key,
    title: values.title,
    display_order: values.display_order,
    stage: values.stage ?? "published",
    is_enabled: values.is_enabled ?? true,
    description: values.description ?? null,
    config: values.config ?? {},
    created_at: values.created_at ?? "",
    updated_at: values.updated_at ?? "",
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("SectionRenderer", () => {
  it("renders enabled published sections in database order", () => {
    const data: PortfolioData = {
      ...emptyPortfolio,
      sections: [
        section({
          section_key: "about",
          title: "About me",
          display_order: 2,
        }),
        section({
          section_key: "hero",
          title: "Welcome",
          display_order: 1,
        }),
        section({
          section_key: "projects",
          title: "Disabled",
          display_order: 0,
          is_enabled: false,
        }),
        section({
          section_key: "skills",
          title: "Draft",
          display_order: 0,
          stage: "draft",
        }),
      ],
    };

    const markup = renderToStaticMarkup(<SectionRenderer data={data} />);
    expect(markup.indexOf("Welcome")).toBeLessThan(markup.indexOf("About me"));
    expect(markup).not.toContain("Disabled");
    expect(markup).not.toContain("Draft");
  });

  it("logs and skips unknown sections and invalid section configuration", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    const data: PortfolioData = {
      ...emptyPortfolio,
      sections: [
        section({
          section_key: "projects",
          title: "Invalid projects",
          display_order: 1,
          config: { columns: 99 },
        }),
        section({
          section_key: "not_registered",
          title: "Unknown section",
          display_order: 2,
        }),
      ],
    };

    const markup = renderToStaticMarkup(<SectionRenderer data={data} />);
    expect(markup).toBe("");
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it("shows a clear empty state when there are no enabled published sections", () => {
    const markup = renderToStaticMarkup(
      <SectionRenderer
        data={{
          ...emptyPortfolio,
          sections: [
            section({
              section_key: "hero",
              title: "Not enabled",
              display_order: 0,
              is_enabled: false,
            }),
          ],
        }}
      />
    );

    expect(markup).toContain("Nothing published yet");
  });
});
