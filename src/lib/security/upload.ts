export const MAX_UPLOAD_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_UPLOAD_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
] as const;

export type AllowedUploadMimeType = (typeof ALLOWED_UPLOAD_MIME_TYPES)[number];

export function isAllowedMimeType(mimeType: string): mimeType is AllowedUploadMimeType {
  return (ALLOWED_UPLOAD_MIME_TYPES as readonly string[]).includes(mimeType);
}

export interface UploadValidationResult {
  valid: boolean;
  error?: string;
}

/**
 * Validates file MIME type (explicitly rejecting image/svg+xml) and size (<= 5 MB).
 */
export function validateUploadFile(file: {
  type: string;
  size: number;
  name?: string;
}): UploadValidationResult {
  if (!isAllowedMimeType(file.type)) {
    return {
      valid: false,
      error: `Unsupported file type "${file.type || "unknown"}". Allowed types: JPEG, PNG, WebP, PDF.`,
    };
  }

  if (file.size <= 0) {
    return {
      valid: false,
      error: "File cannot be empty.",
    };
  }

  if (file.size > MAX_UPLOAD_SIZE_BYTES) {
    return {
      valid: false,
      error: `File size exceeds the 5 MB limit (${file.size} bytes).`,
    };
  }

  return { valid: true };
}
