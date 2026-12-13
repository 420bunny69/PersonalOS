export default function PreviewLoading() {
  return (
    <div aria-live="polite" className="mx-auto max-w-6xl space-y-5 px-4 py-10" role="status">
      <div className="h-8 w-56 animate-pulse rounded-lg bg-muted" />
      <div className="h-48 animate-pulse rounded-2xl bg-muted" />
      <div className="h-48 animate-pulse rounded-2xl bg-muted" />
      <span className="sr-only">Loading private preview…</span>
    </div>
  );
}
