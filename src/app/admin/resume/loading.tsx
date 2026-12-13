export default function ResumeLoading() {
  return (
    <div aria-busy="true" className="space-y-5">
      <div className="h-9 w-64 animate-pulse rounded-lg bg-muted" />
      <div className="h-56 animate-pulse rounded-2xl border border-border bg-card" />
      <span className="sr-only">Loading resume versions...</span>
    </div>
  );
}
