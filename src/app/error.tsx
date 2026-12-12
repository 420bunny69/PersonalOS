"use client";

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="mx-auto flex min-h-[60vh] max-w-2xl flex-col items-center justify-center px-5 py-16 text-center">
      <p className="text-sm font-semibold uppercase tracking-[0.18em] text-primary">
        Something went wrong
      </p>
      <h1 className="mt-4 text-3xl font-semibold tracking-tight text-foreground">
        The portfolio could not be loaded
      </h1>
      <p className="mt-3 text-base leading-7 text-muted-foreground">
        Please try again. If the problem continues, check the server logs.
      </p>
      <button
        className="mt-7 inline-flex min-h-11 items-center justify-center rounded-full bg-primary px-6 text-sm font-semibold text-primary-foreground"
        onClick={reset}
        type="button"
      >
        Try again
      </button>
    </main>
  );
}
