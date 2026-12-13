export default function ProjectsLoading() {
  return (
    <div aria-live="polite" className="space-y-5" role="status">
      <div className="h-8 w-48 animate-pulse rounded-lg bg-muted" />
      <div className="h-20 animate-pulse rounded-2xl bg-muted" />
      <div className="h-72 animate-pulse rounded-2xl bg-muted" />
      <span className="sr-only">Loading project editor…</span>
    </div>
  );
}
