import type { ComponentType, ReactNode } from "react";
import { z } from "zod";
import type { PortfolioData } from "@/lib/db/portfolio";
import type { Tables } from "@/lib/supabase/types";
import {
  AboutSection,
  AchievementsSection,
  ContactSection,
  EducationSection,
  ExperienceSection,
  ExploringSection,
  HeroSection,
  ProjectsSection,
  SkillsSection,
} from "@/components/sections/public-sections";
import {
  aboutSectionConfigSchema,
  achievementsSectionConfigSchema,
  contactSectionConfigSchema,
  educationSectionConfigSchema,
  experienceSectionConfigSchema,
  exploringSectionConfigSchema,
  heroSectionConfigSchema,
  projectsSectionConfigSchema,
  skillsSectionConfigSchema,
} from "./schemas";

export type SiteSection = Tables<"site_sections">;

export interface SectionComponentProps<TConfig> {
  section: SiteSection;
  config: TConfig;
  data: PortfolioData;
}

interface SectionDefinition {
  key: string;
  label: string;
  configSchema: z.ZodType;
  render: (section: SiteSection, data: PortfolioData) => ReactNode;
}

function defineSection<TSchema extends z.ZodType>(
  key: string,
  label: string,
  configSchema: TSchema,
  Component: ComponentType<SectionComponentProps<z.output<TSchema>>>
): SectionDefinition {
  return {
    key,
    label,
    configSchema,
    render(section, data) {
      const parsed = configSchema.safeParse(section.config ?? {});
      if (!parsed.success) {
        console.warn(
          `[SectionRegistry] Invalid config for "${key}" (id=${section.id}) — skipped.`,
          parsed.error.flatten()
        );
        return null;
      }

      return <Component section={section} config={parsed.data} data={data} />;
    },
  };
}

export const sectionRegistry = {
  hero: defineSection("hero", "Hero", heroSectionConfigSchema, HeroSection),
  about: defineSection("about", "About", aboutSectionConfigSchema, AboutSection),
  projects: defineSection(
    "projects",
    "Featured projects",
    projectsSectionConfigSchema,
    ProjectsSection
  ),
  skills: defineSection("skills", "Technical skills", skillsSectionConfigSchema, SkillsSection),
  education: defineSection(
    "education",
    "Education",
    educationSectionConfigSchema,
    EducationSection
  ),
  experience: defineSection(
    "experience",
    "Experience and activities",
    experienceSectionConfigSchema,
    ExperienceSection
  ),
  achievements: defineSection(
    "achievements",
    "Achievements",
    achievementsSectionConfigSchema,
    AchievementsSection
  ),
  currently_exploring: defineSection(
    "currently_exploring",
    "Currently exploring",
    exploringSectionConfigSchema,
    ExploringSection
  ),
  contact: defineSection(
    "contact",
    "Contact",
    contactSectionConfigSchema,
    ContactSection
  ),
} satisfies Record<string, SectionDefinition>;
