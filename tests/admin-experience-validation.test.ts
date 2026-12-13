import { describe, expect, it } from "vitest";
import {
  achievementSchema,
  achievementCertificateRegistrationSchema,
  educationSchema,
  experienceSchema,
  resumeUploadSchema,
} from "@/lib/validation/admin-experience";

describe("education and experience validation", () => {
  it("clears the end date for current records", () => {
    const parsed = educationSchema.safeParse({
      institution: "University",
      degree: "BSc",
      start_date: "2024-01-01",
      end_date: "2025-01-01",
      is_current: true,
    });

    expect(parsed.success).toBe(true);
    if (parsed.success) expect(parsed.data.end_date).toBeNull();
  });

  it("rejects invalid date order and invalid calendar dates", () => {
    const base = {
      experience_type: "full_time",
      organization: "Example",
      role_title: "Engineer",
      start_date: "2025-04-01",
    };

    expect(
      experienceSchema.safeParse({
        ...base,
        end_date: "2025-04-01",
      }).success
    ).toBe(false);
    expect(
      experienceSchema.safeParse({
        ...base,
        start_date: "2025-02-30",
      }).success
    ).toBe(false);
  });
});

describe("achievement and resume validation", () => {
  const achievement = {
    title: "Certificate",
    issuer: "Example",
    category: "certification",
  };

  it("accepts HTTPS credential URLs and rejects other schemes", () => {
    expect(
      achievementSchema.safeParse({
        ...achievement,
        credential_url: "https://example.com/credential",
      }).success
    ).toBe(true);
    expect(
      achievementSchema.safeParse({
        ...achievement,
        credential_url: "http://example.com/credential",
      }).success
    ).toBe(false);
    expect(
      achievementSchema.safeParse({
        ...achievement,
        credential_url: "javascript:alert(1)",
      }).success
    ).toBe(false);
  });

  it("accepts only a valid PDF upload within the size limit", () => {
    const resume = {
      title: "Resume",
      version_label: "v1",
      storagePath:
        "resumes/8a7304b5-393a-4b9a-93ae-2343aab34a90/2ca7952f-7917-4a14-9e45-018e7494fbc2.pdf",
      fileName: "resume.pdf",
      mimeType: "application/pdf",
      sizeBytes: 1024,
    };

    expect(resumeUploadSchema.safeParse(resume).success).toBe(true);
    expect(
      resumeUploadSchema.safeParse({
        ...resume,
        mimeType: "image/png",
      }).success
    ).toBe(false);
    expect(
      resumeUploadSchema.safeParse({
        ...resume,
        sizeBytes: 5 * 1024 * 1024 + 1,
      }).success
    ).toBe(false);
  });

  it("accepts certificate image types only under the achievement upload path", () => {
    const certificate = {
      achievementId: "8a7304b5-393a-4b9a-93ae-2343aab34a90",
      storagePath:
        "certificates/8a7304b5-393a-4b9a-93ae-2343aab34a90/certificate.png",
      fileName: "certificate.png",
      mimeType: "image/png",
      sizeBytes: 1024,
    };

    expect(
      achievementCertificateRegistrationSchema.safeParse(certificate).success
    ).toBe(true);
    expect(
      achievementCertificateRegistrationSchema.safeParse({
        ...certificate,
        storagePath: "projects/another-record/certificate.png",
      }).success
    ).toBe(false);
    expect(
      achievementCertificateRegistrationSchema.safeParse({
        ...certificate,
        mimeType: "application/pdf",
      }).success
    ).toBe(false);
  });
});
