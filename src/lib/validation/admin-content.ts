import { z } from "zod";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .default("")
    .transform((value) => value || null);

const statusSchema = z.enum(["draft", "published", "archived"]);

const listField = z
  .union([z.array(z.string().trim().min(1).max(120)), z.string().max(3000)])
  .transform((value) => {
    const items = Array.isArray(value) ? value : value.split(/[\n,]/);
    return [...new Set(items.map((item) => item.trim()).filter(Boolean))].slice(
      0,
      50
    );
  });

const slugSchema = z
  .string()
  .trim()
  .min(1, "Enter a slug.")
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase letters, numbers, and hyphens.");

export const skillCategorySchema = z
  .object({
    slug: slugSchema,
    name: z.string().trim().min(1, "Enter a category name.").max(100),
    description: optionalText(1000),
    status: statusSchema.default("draft"),
  })
  .strict();

export const skillSchema = z
  .object({
    category_id: z.string().uuid("Choose a skill category."),
    name: z.string().trim().min(1, "Enter a skill name.").max(100),
    icon_key: optionalText(120),
    description: optionalText(1000),
    status: statusSchema.default("draft"),
  })
  .strict();

const profileEmail = z
  .string()
  .trim()
  .max(254)
  .optional()
  .default("")
  .refine((value) => !value || z.email().safeParse(value).success, {
    message: "Enter a valid email address.",
  })
  .transform((value) => value || null);

export const profileSchema = z
  .object({
    full_name: z.string().trim().min(1, "Enter your name.").max(160),
    headline: z.string().trim().min(1, "Enter a headline.").max(240),
    short_bio: z.string().trim().min(1, "Enter a short bio.").max(1000),
    about_markdown: z.string().trim().max(20_000).default(""),
    location: optionalText(160),
    email: profileEmail,
    availability_status: z.enum([
      "open",
      "limited",
      "unavailable",
      "hidden",
    ]),
    availability_text: optionalText(240),
    interests: listField,
    learning_goals: listField,
  })
  .strict();

const socialUrl = z
  .string()
  .trim()
  .min(1, "Enter a profile URL.")
  .max(2048)
  .url("Enter a valid http or https URL.")
  .refine((value) => {
    const url = new URL(value);
    return url.protocol === "https:" || url.protocol === "http:";
  }, "Enter a valid http or https URL.");

export const socialLinkSchema = z
  .object({
    platform: z
      .string()
      .trim()
      .min(1, "Enter a platform.")
      .max(60)
      .regex(/^[a-zA-Z0-9._-]+$/, "Use letters, numbers, dots, or hyphens."),
    label: z.string().trim().min(1, "Enter a display label.").max(100),
    url: socialUrl,
    icon_key: optionalText(120),
    status: statusSchema.default("draft"),
  })
  .strict();

export const adminContentIdSchema = z.string().uuid();
export const adminContentStatusSchema = statusSchema;

export type SkillCategoryInput = z.output<typeof skillCategorySchema>;
export type SkillInput = z.output<typeof skillSchema>;
export type ProfileInput = z.output<typeof profileSchema>;
export type SocialLinkInput = z.output<typeof socialLinkSchema>;
