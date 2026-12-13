import { z } from "zod";
import { MAX_UPLOAD_SIZE_BYTES } from "@/lib/security/upload";

const uuidSchema = z.string().uuid();
const dateSchema = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Enter a valid date.")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return (
      !Number.isNaN(date.valueOf()) &&
      date.toISOString().slice(0, 10) === value
    );
  }, "Enter a valid date.");

const optionalDate = z
  .union([z.literal(""), dateSchema, z.null()])
  .optional()
  .transform((value) => value || null);

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .default("")
    .transform((value) => value || null);

const listField = z
  .union([
    z.array(z.string().trim().min(1).max(120)),
    z.string().max(3000),
  ])
  .optional()
  .default("")
  .transform((value) => {
    const items = Array.isArray(value) ? value : value.split(/[\n,]/);
    return [...new Set(items.map((item) => item.trim()).filter(Boolean))].slice(
      0,
      50
    );
  });

function validateDateRange(
  value: {
    start_date: string;
    end_date: string | null;
    is_current?: boolean;
  },
  context: z.RefinementCtx
) {
  if (
    !value.is_current &&
    value.end_date &&
    value.end_date <= value.start_date
  ) {
    context.addIssue({
      code: "custom",
      path: ["end_date"],
      message: "End date must be after the start date.",
    });
  }
}

export const educationSchema = z
  .object({
    institution: z.string().trim().min(1, "Enter an institution.").max(200),
    degree: z.string().trim().min(1, "Enter a degree.").max(200),
    field_of_study: optionalText(200),
    location: optionalText(160),
    start_date: dateSchema,
    end_date: optionalDate,
    is_current: z.boolean().default(false),
    grade_label: optionalText(100),
    description: optionalText(5000),
    coursework: listField,
  })
  .strict()
  .superRefine(validateDateRange)
  .transform((value) => ({
    ...value,
    end_date: value.is_current ? null : value.end_date,
  }));

export const experienceSchema = z
  .object({
    experience_type: z.enum([
      "internship",
      "full_time",
      "freelance",
      "academic",
      "club",
      "volunteering",
    ]),
    organization: z
      .string()
      .trim()
      .min(1, "Enter an organization.")
      .max(200),
    role_title: z.string().trim().min(1, "Enter a role title.").max(200),
    location: optionalText(160),
    start_date: dateSchema,
    end_date: optionalDate,
    is_current: z.boolean().default(false),
    description: optionalText(5000),
    highlights: listField,
    technologies: listField,
  })
  .strict()
  .superRefine(validateDateRange)
  .transform((value) => ({
    ...value,
    end_date: value.is_current ? null : value.end_date,
  }));

const optionalHttpsUrl = z
  .string()
  .trim()
  .max(2048)
  .optional()
  .default("")
  .refine((value) => {
    if (!value) return true;
    try {
      return new URL(value).protocol === "https:";
    } catch {
      return false;
    }
  }, "Enter a valid HTTPS URL.")
  .transform((value) => value || null);

const optionalHttpUrl = z
  .string()
  .trim()
  .max(2048)
  .optional()
  .default("")
  .refine((value) => {
    if (!value) return true;
    try {
      const protocol = new URL(value).protocol;
      return protocol === "https:" || protocol === "http:";
    } catch {
      return false;
    }
  }, "Enter a valid HTTP or HTTPS URL.")
  .transform((value) => value || null);

export const achievementSchema = z
  .object({
    title: z.string().trim().min(1, "Enter a title.").max(200),
    issuer: z.string().trim().min(1, "Enter an issuer.").max(200),
    category: z.enum(["certification", "award", "competition", "course"]),
    issued_date: optionalDate,
    description: optionalText(5000),
    credential_url: optionalHttpsUrl,
  })
  .strict();

export const currentlyExploringSchema = z
  .object({
    title: z.string().trim().min(1, "Enter a title.").max(200),
    topic: z.string().trim().min(1, "Enter a topic.").max(120).default("Technology"),
    description: z.string().trim().max(2000).default(""),
    progress_label: optionalText(120),
    resource_url: optionalHttpUrl,
    icon_key: optionalText(120),
  })
  .strict();

export const resumeMetadataSchema = z
  .object({
    title: z.string().trim().min(1, "Enter a resume title.").max(160),
    version_label: z
      .string()
      .trim()
      .min(1, "Enter a version label.")
      .max(80),
  })
  .strict();

export const resumeUploadSchema = resumeMetadataSchema
  .extend({
    storagePath: z
      .string()
      .regex(
        /^resumes\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.pdf$/i,
        "The resume upload path is invalid."
      ),
    fileName: z
      .string()
      .trim()
      .min(1)
      .max(255)
      .refine((value) => value.toLowerCase().endsWith(".pdf"), {
        message: "Choose a PDF file.",
      }),
    mimeType: z.literal("application/pdf"),
    sizeBytes: z.number().int().min(1).max(MAX_UPLOAD_SIZE_BYTES),
  })
  .strict();

export const achievementCertificateRegistrationSchema = z
  .object({
    achievementId: uuidSchema,
    storagePath: z.string().min(1).max(512),
    fileName: z.string().trim().min(1).max(255),
    mimeType: z.enum(["image/jpeg", "image/png", "image/webp"]),
    sizeBytes: z.number().int().min(1).max(MAX_UPLOAD_SIZE_BYTES),
    altText: z.string().trim().max(500).optional().default(""),
  })
  .strict()
  .refine(
    ({ achievementId, storagePath }) =>
      storagePath.startsWith(`certificates/${achievementId}/`),
    {
      path: ["storagePath"],
      message: "The certificate upload path is invalid.",
    }
  );

export type EducationInput = z.output<typeof educationSchema>;
export type ExperienceInput = z.output<typeof experienceSchema>;
export type AchievementInput = z.output<typeof achievementSchema>;
export type CurrentlyExploringInput = z.output<typeof currentlyExploringSchema>;
