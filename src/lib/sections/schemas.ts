import { z } from "zod";

const listConfig = {
  maxItems: z.number().int().min(1).max(100).default(8),
};

export const heroSectionConfigSchema = z.object({
  showAvailability: z.boolean().default(true),
  showSocialLinks: z.boolean().default(true),
});

export const aboutSectionConfigSchema = z.object({
  showInterests: z.boolean().default(true),
  showLearningGoals: z.boolean().default(true),
});

export const projectsSectionConfigSchema = z.object({
  ...listConfig,
  columns: z.union([z.literal(2), z.literal(3)]).default(3),
  featuredOnly: z.boolean().default(false),
});

export const skillsSectionConfigSchema = z.object({
  showDescriptions: z.boolean().default(true),
});

export const educationSectionConfigSchema = z.object(listConfig);
export const experienceSectionConfigSchema = z.object(listConfig);
export const achievementsSectionConfigSchema = z.object(listConfig);
export const exploringSectionConfigSchema = z.object(listConfig);

export const contactSectionConfigSchema = z.object({
  showForm: z.boolean().default(true),
});
