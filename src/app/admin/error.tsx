"use client";

export default function AdminError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6">
      <h1 className="text-lg font-semibold">Admin content could not be loaded</h1>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        Refresh the page to try again. Saved content is not changed by this
        display error.
      </p>
      <button
        className="mt-5 inline-flex min-h-10 items-center rounded-full border border-border px-4 text-sm font-medium hover:bg-muted"
        onClick={reset}
        type="button"
      >
        Try again
      </button>
    </div>
  );
}
