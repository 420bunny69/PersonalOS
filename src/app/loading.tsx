export default function Loading() {
  return (
    <main
      aria-label="Loading portfolio"
      className="mx-auto grid min-h-[60vh] w-full max-w-7xl animate-pulse gap-6 px-5 py-16 sm:px-8 lg:grid-cols-2 lg:items-center lg:px-12"
      role="status"
    >
      <div>
        <div className="h-4 w-40 rounded bg-muted" />
        <div className="mt-6 h-12 max-w-xl rounded bg-muted sm:h-16" />
        <div className="mt-4 h-6 max-w-md rounded bg-muted" />
        <div className="mt-3 h-4 max-w-lg rounded bg-muted" />
      </div>
      <div className="aspect-[4/5] max-w-sm rounded-3xl bg-muted lg:justify-self-end" />
      <span className="sr-only">Loading published portfolio…</span>
    </main>
  );
}
