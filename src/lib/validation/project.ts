import { z } from "zod";
import {
  ALLOWED_UPLOAD_MIME_TYPES,
  MAX_UPLOAD_SIZE_BYTES,
} from "@/lib/security/upload";

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .default("")
    .transform((value) => value || null);

const urlField = z
  .string()
  .trim()
  .max(2048)
  .optional()
  .default("")
  .refine((value) => {
    if (!value) return true;
    try {
      const url = new URL(value);
      return url.protocol === "https:" || url.protocol === "http:";
    } catch {
      return false;
    }
  }, "Enter a valid http or https URL.")
  .transform((value) => value || null);

const listField = z
  .union([
    z.array(z.string().trim().min(1).max(100)),
    z.string().max(3000),
  ])
  .transform((value) => {
    const items = Array.isArray(value)
      ? value
      : value.split(/[\n,]/);
    return [...new Set(items.map((item) => item.trim()).filter(Boolean))].slice(
      0,
      50
    );
  });

export const projectSchema = z
  .object({
    slug: z
      .string()
      .trim()
      .min(1, "Enter a URL slug.")
      .max(80)
      .regex(
        /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
        "Use lowercase letters, numbers, and single hyphens."
      ),
    title: z.string().trim().min(1, "Enter a project title.").max(160),
    summary: z.string().trim().min(1, "Enter a short summary.").max(500),
    description: z.string().trim().max(10_000).optional().default(""),
    objectives: optionalText(5_000),
    challenges: optionalText(5_000),
    outcomes: optionalText(5_000),
    features: listField,
    technologies: listField,
    category: z.string().trim().min(1, "Choose a category.").max(80),
    github_url: urlField,
    live_url: urlField,
    is_featured: z.boolean().default(false),
  })
  .strict();

export type ProjectInput = z.output<typeof projectSchema>;

const imageMimeType = z.enum(
  ALLOWED_UPLOAD_MIME_TYPES.filter((type) => type.startsWith("image/")) as [
    "image/jpeg",
    "image/png",
    "image/webp",
  ]
);

export const projectMediaRegistrationSchema = z
  .object({
    projectId: z.string().uuid(),
    storagePath: z.string().min(1).max(240),
    fileName: z.string().trim().min(1).max(180),
    mimeType: imageMimeType,
    sizeBytes: z.number().int().positive().max(MAX_UPLOAD_SIZE_BYTES),
    isCover: z.boolean().default(false),
    altText: z.string().trim().max(300).optional().default(""),
  })
  .strict()
  .superRefine((value, context) => {
    const expectedPrefix = `projects/${value.projectId}/`;
    const fileName = value.storagePath.startsWith(expectedPrefix)
      ? value.storagePath.slice(expectedPrefix.length)
      : "";

    if (
      !fileName ||
      !/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,200}$/.test(fileName) ||
      fileName.includes("..")
    ) {
      context.addIssue({
        code: "custom",
        path: ["storagePath"],
        message: "Invalid project image path.",
      });
    }
  });

export type ProjectMediaRegistration = z.output<
  typeof projectMediaRegistrationSchema
>;
