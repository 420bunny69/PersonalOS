"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition, type FormEvent } from "react";
import {
  registerAchievementCertificate,
  removeAchievementCertificate,
} from "@/app/admin/experience/media-actions";
import type { AdminCertificateImage } from "@/lib/db/admin-experience";
import { createClient } from "@/lib/supabase/browser";
import {
  MAX_UPLOAD_SIZE_BYTES,
  validateUploadFile,
} from "@/lib/security/upload";

type ActionResult<T = undefined> =
  | { success: true; data: T; warning?: string }
  | {
      success: false;
      error: string;
      safeToDeleteUpload?: boolean;
    };

const certificateMimeTypes = ["image/jpeg", "image/png", "image/webp"];

export function CertificateImageControl({
  achievementId,
  certificate,
}: {
  achievementId: string;
  certificate: AdminCertificateImage | null;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState("");

  async function handleUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setMessage("");
    const form = event.currentTarget;
    const file = inputRef.current?.files?.[0];
    if (!file) {
      setMessage("Choose a certificate image first.");
      return;
    }

    const validation = validateUploadFile(file);
    if (
      !validation.valid ||
      !certificateMimeTypes.includes(file.type) ||
      file.size > MAX_UPLOAD_SIZE_BYTES
    ) {
      setMessage(
        validation.error ||
          "Choose a JPEG, PNG, or WebP certificate image no larger than 5 MB."
      );
      return;
    }

    const safeName = file.name
      .normalize("NFKD")
      .replace(/[^a-zA-Z0-9._-]/g, "-")
      .replace(/-+/g, "-")
      .slice(0, 100);
    const storagePath = `certificates/${achievementId}/${crypto.randomUUID()}-${safeName}`;
    const client = createClient();
    startTransition(async () => {
      let uploadFailed = false;
      try {
        const result = await client.storage
          .from("portfolio-private")
          .upload(storagePath, file, {
            contentType: file.type,
            upsert: false,
          });
        uploadFailed = Boolean(result.error);
      } catch {
        uploadFailed = true;
      }
      if (uploadFailed) {
        setMessage("The certificate image could not be uploaded. Try again.");
        return;
      }

      let result: ActionResult<{ id: string }>;
      try {
        result = await registerAchievementCertificate({
          achievementId,
          storagePath,
          fileName: file.name,
          mimeType: file.type,
          sizeBytes: file.size,
          altText: "",
        });
      } catch {
        setMessage(
          "The registration response was interrupted. Refresh to check whether the certificate image was attached before retrying."
        );
        return;
      }

      if (!result.success) {
        let cleanupWarning = "";
        if (result.safeToDeleteUpload) {
          const { error: cleanupError } = await client.storage
            .from("portfolio-private")
            .remove([storagePath]);
          if (cleanupError) cleanupWarning = " The unused upload could not be removed.";
        }
        setMessage(`${result.error}${cleanupWarning}`);
        return;
      }

      setMessage(result.warning || "Certificate image attached.");
      form.reset();
      router.refresh();
    });
  }

  function handleRemove() {
    if (!window.confirm("Remove this certificate image?")) return;
    setMessage("");
    startTransition(async () => {
      try {
        const result = await removeAchievementCertificate(achievementId);
        setMessage(
          result.success
            ? result.warning || "Certificate image removed."
            : result.error
        );
        if (result.success) router.refresh();
      } catch {
        setMessage("The certificate image could not be removed. Refresh and try again.");
      }
    });
  }

  return (
    <div className="mt-5 rounded-xl border border-border p-4">
      <h3 className="text-sm font-semibold">Certificate image</h3>
      {certificate ? (
        <div className="mt-3 flex flex-wrap items-center gap-4">
          <Image
            alt={certificate.altText || certificate.fileName}
            className="h-24 w-32 rounded-lg border border-border object-cover"
            height={96}
            src={certificate.url}
            unoptimized
            width={128}
          />
          <div className="min-w-0">
            <p className="break-all text-sm text-muted-foreground">
              {certificate.fileName}
            </p>
            <button
              className="mt-2 text-sm font-medium text-destructive underline-offset-4 hover:underline disabled:opacity-50"
              disabled={isPending}
              onClick={handleRemove}
              type="button"
            >
              Remove image
            </button>
          </div>
        </div>
      ) : (
        <form className="mt-3 space-y-3" onSubmit={handleUpload}>
          <input
            accept="image/jpeg,image/png,image/webp"
            className="block w-full text-sm text-muted-foreground file:mr-3 file:rounded-full file:border-0 file:bg-muted file:px-4 file:py-2 file:text-sm file:font-medium file:text-foreground"
            disabled={isPending}
            ref={inputRef}
            type="file"
          />
          <button
            className="inline-flex min-h-9 items-center rounded-full border border-border px-4 text-sm font-medium transition hover:bg-muted disabled:opacity-50"
            disabled={isPending}
            type="submit"
          >
            {isPending ? "Uploading..." : "Upload image"}
          </button>
        </form>
      )}
      {message && (
        <p aria-live="polite" className="mt-3 text-sm text-muted-foreground" role="status">
          {message}
        </p>
      )}
    </div>
  );
}
