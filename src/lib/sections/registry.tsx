import type { ComponentType, ReactNode } from "react";
import { z } from "zod";
import type { PortfolioData } from "@/lib/db/portfolio";
import type { Json, Tables } from "@/lib/supabase/types";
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

export interface SectionConfigFormField {
  name: string;
  label: string;
  kind: "boolean" | "number" | "choice";
  defaultValue: boolean | number | string;
  minimum?: number;
  maximum?: number;
  choices?: Array<number | string>;
}

export interface SectionConfigForm {
  config: Json;
  fields: SectionConfigFormField[];
  valid: boolean;
}

type JsonSchemaProperty = {
  type?: string | string[];
  title?: string;
  minimum?: number;
  maximum?: number;
  enum?: Array<string | number | boolean | null>;
  const?: string | number | boolean | null;
  anyOf?: JsonSchemaProperty[];
  oneOf?: JsonSchemaProperty[];
};

function isJson(value: unknown): value is Json {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return true;
  }
  if (Array.isArray(value)) return value.every(isJson);
  if (typeof value !== "object") return false;
  return Object.values(value).every(isJson);
}

function isJsonObject(value: unknown): value is Record<string, Json> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Object.values(value).every(isJson)
  );
}

function choiceValues(property: JsonSchemaProperty): Array<string | number> {
  const values = property.enum ?? [
    ...(property.const === undefined ? [] : [property.const]),
    ...(property.anyOf ?? []).flatMap((option) =>
      option.const === undefined ? (option.enum ?? []) : [option.const]
    ),
    ...(property.oneOf ?? []).flatMap((option) =>
      option.const === undefined ? (option.enum ?? []) : [option.const]
    ),
  ];
  return values.filter(
    (value): value is string | number =>
      typeof value === "string" || typeof value === "number"
  );
}

function humanizeConfigField(name: string): string {
  return name
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/_/g, " ")
    .replace(/^./, (character) => character.toUpperCase());
}

function toConfigFormField(
  name: string,
  property: JsonSchemaProperty,
  config: Record<string, unknown>
): SectionConfigFormField {
  const choices = choiceValues(property);
  const kind =
    property.type === "boolean"
      ? "boolean"
      : property.type === "number" || property.type === "integer"
        ? "number"
        : choices.length > 0
          ? "choice"
          : null;
  if (!kind) {
    throw new Error(`Unsupported config schema field "${name}".`);
  }

  const fallback = property.const ?? property.enum?.[0];
  const defaultValue = config[name] ?? fallback;
  let resolvedDefault: boolean | number | string;
  if (kind === "boolean") {
    if (typeof defaultValue !== "boolean") {
      throw new Error(`Config schema field "${name}" has no usable default.`);
    }
    resolvedDefault = defaultValue;
  } else if (kind === "number") {
    if (typeof defaultValue !== "number") {
      throw new Error(`Config schema field "${name}" has no usable default.`);
    }
    resolvedDefault = defaultValue;
  } else {
    if (typeof defaultValue !== "string" && typeof defaultValue !== "number") {
      throw new Error(`Config schema field "${name}" has no usable default.`);
    }
    resolvedDefault = defaultValue;
  }

  return {
    name,
    label: property.title || humanizeConfigField(name),
    kind,
    defaultValue: resolvedDefault,
    ...(property.minimum === undefined ? {} : { minimum: property.minimum }),
    ...(property.maximum === undefined ? {} : { maximum: property.maximum }),
    ...(kind === "choice" ? { choices } : {}),
  };
}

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

export function getSectionConfigForm(
  sectionKey: string,
  value: unknown
): SectionConfigForm | null {
  if (!Object.hasOwn(sectionRegistry, sectionKey)) return null;

  const definition =
    sectionRegistry[sectionKey as keyof typeof sectionRegistry];
  const parsed = definition.configSchema.safeParse(value ?? {});
  const resolved = parsed.success
    ? parsed
    : definition.configSchema.safeParse({});
  if (!resolved.success || !isJsonObject(resolved.data)) {
    throw new Error(`Could not create a valid config form for "${sectionKey}".`);
  }

  const jsonSchema = definition.configSchema.toJSONSchema({
    target: "draft-07",
  });
  const properties = (jsonSchema.properties ?? {}) as Record<
    string,
    JsonSchemaProperty
  >;
  const config = resolved.data;

  return {
    config: resolved.data,
    fields: Object.entries(properties).map(([name, property]) =>
      toConfigFormField(name, property, config)
    ),
    valid: parsed.success,
  };
}
