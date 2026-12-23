export default function BuilderLoading() {
  return (
    <div className="container flex-1 space-y-6 py-8" role="status" aria-label="Loading builder">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-2">
          <div className="h-7 w-32 animate-pulse rounded-lg bg-surface/5" />
          <div className="h-4 w-64 animate-pulse rounded bg-surface/5" />
        </div>
        <div className="h-9 w-40 animate-pulse rounded-xl bg-surface/5" />
      </div>

      <div className="grid gap-6 lg:grid-cols-[16rem_1fr] xl:grid-cols-[16rem_1fr_18rem]">
        <div className="surface h-72 animate-pulse p-4" />
        <div className="surface h-96 animate-pulse p-4" />
        <div className="surface h-72 animate-pulse p-4" />
      </div>
    </div>
  )
}
