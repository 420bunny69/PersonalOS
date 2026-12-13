export default function ExperienceLoading() {
  return (
    <div aria-busy="true" className="space-y-5">
      <div className="h-9 w-64 animate-pulse rounded-lg bg-muted" />
      <div className="h-5 w-full max-w-xl animate-pulse rounded-lg bg-muted" />
      <div className="h-72 animate-pulse rounded-2xl border border-border bg-card" />
      <span className="sr-only">Loading education and activity content…</span>
    </div>
  );
}
