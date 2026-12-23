export default function DashboardLoading() {
  return (
    <div className="container flex-1 space-y-10 py-10" role="status" aria-label="Loading dashboard">
      <div className="space-y-3">
        <div className="h-8 w-48 animate-pulse rounded-lg bg-surface/5" />
        <div className="h-4 w-72 animate-pulse rounded bg-surface/5" />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="surface p-5">
            <div className="h-3 w-24 animate-pulse rounded bg-surface/5" />
            <div className="mt-3 h-7 w-16 animate-pulse rounded bg-surface/5" />
          </div>
        ))}
      </div>

      <div className="surface space-y-4 p-6 sm:p-8">
        <div className="h-5 w-40 animate-pulse rounded bg-surface/5" />
        <div className="grid gap-4 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-40 animate-pulse rounded-2xl border border-line/5 bg-surface/[0.02]"
            />
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="surface h-44 animate-pulse" />
        ))}
      </div>
    </div>
  )
}
