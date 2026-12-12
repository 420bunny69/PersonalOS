import { z } from "zod";

export const contactSubmissionSchema = z
  .object({
    name: z.string().trim().min(1).max(120),
    email: z.string().trim().email().max(254),
    subject: z.string().trim().max(160).default(""),
    message: z.string().trim().min(10).max(5000),
    website: z.string().max(256).optional().default(""),
  })
  .strict();

export const analyticsEventSchema = z
  .object({
    event_type: z.enum([
      "page_view",
      "project_view",
      "blog_view",
      "resume_download",
      "outbound_click",
    ]),
    path: z.string().trim().min(1).max(2048).startsWith("/"),
    entity_id: z.string().uuid().optional(),
    referrer: z.string().trim().max(2048).optional(),
    session_id: z.string().trim().min(1).max(256).optional(),
    metadata: z.record(z.string(), z.json()).optional().default({}),
  })
  .strict();
