export default function Loading() {
  return (
    <div className="flex min-h-screen items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <span
          className="h-8 w-8 animate-spin rounded-full border-2 border-white/15 border-t-indigo-400"
          role="status"
          aria-label="Loading"
        />
        <p className="text-sm text-slate-400">Loading…</p>
      </div>
    </div>
  )
}
