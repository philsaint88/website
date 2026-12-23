'use client'
import { useDroppable } from '@dnd-kit/core'
import clsx from 'clsx'
import { NodeView } from './Preview'
import type { BuilderNode } from './types'

export function BuilderCanvas({
  nodes,
  selectedId,
  onSelect,
  onRemove
}: {
  nodes: BuilderNode[]
  selectedId: string | null
  onSelect: (id: string) => void
  onRemove: (id: string) => void
}) {
  const { setNodeRef, isOver } = useDroppable({ id: 'canvas' })

  return (
    <div
      ref={setNodeRef}
      role="region"
      aria-label="Canvas"
      className={clsx(
        'min-h-[24rem] space-y-3 rounded-2xl border border-dashed p-4 transition',
        isOver ? 'border-indigo-400/60 bg-indigo-500/[0.06]' : 'border-line/10'
      )}
    >
      {nodes.length === 0 ? (
        <div className="flex h-full min-h-[21rem] flex-col items-center justify-center gap-2 text-center">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-surface/5 text-slate-500 ring-1 ring-inset ring-line/10">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
              <path
                d="M12 5v14M5 12h14"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              />
            </svg>
          </span>
          <p className="text-sm font-medium text-slate-300">Drop blocks here</p>
          <p className="text-xs text-slate-500">
            Drag an element from the palette to start building.
          </p>
        </div>
      ) : (
        nodes.map((node) => {
          const active = selectedId === node.id
          return (
            <div key={node.id} className="group relative">
              <div
                role="button"
                tabIndex={0}
                aria-pressed={active}
                aria-label={`Select ${node.type} block`}
                onClick={() => onSelect(node.id)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    onSelect(node.id)
                  }
                }}
                className={clsx(
                  'cursor-pointer rounded-xl border p-4 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/60',
                  active
                    ? 'border-indigo-400/60 bg-surface/[0.04] ring-1 ring-indigo-400/40'
                    : 'border-line/10 hover:border-line/25'
                )}
              >
                <span className="absolute left-3 top-3 hidden rounded-md bg-surface/5 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-slate-400 group-hover:inline">
                  {node.type}
                </span>
                <NodeView node={node} />
              </div>
              <button
                type="button"
                onClick={() => onRemove(node.id)}
                aria-label={`Remove ${node.type} block`}
                className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-lg border border-line/10 bg-ink-900/80 text-slate-400 opacity-0 transition hover:border-rose-400/40 hover:text-rose-300 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/60 group-hover:opacity-100"
              >
                <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden="true">
                  <path
                    d="M6 6l12 12M18 6L6 18"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>
              </button>
            </div>
          )
        })
      )}
    </div>
  )
}
