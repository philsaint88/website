export default function TemplatesLoading() {
  return (
    <div className="container flex-1 space-y-8 py-10" role="status" aria-label="Loading templates">
      <div className="space-y-3">
        <div className="h-8 w-44 animate-pulse rounded-lg bg-surface/5" />
        <div className="h-4 w-80 animate-pulse rounded bg-surface/5" />
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <div key={i} className="surface overflow-hidden">
            <div className="h-40 animate-pulse bg-surface/[0.03]" />
            <div className="space-y-3 p-5">
              <div className="h-4 w-1/2 animate-pulse rounded bg-surface/5" />
              <div className="h-9 w-full animate-pulse rounded-xl bg-surface/5" />
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
