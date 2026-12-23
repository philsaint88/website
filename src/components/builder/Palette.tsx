'use client'
import { useDraggable } from '@dnd-kit/core'
import { PALETTE_ITEMS, type NodeType } from './types'

const icons: Record<NodeType, string> = {
  text: 'M4 6h16M4 12h12M4 18h8',
  button: 'M4 8h16v8H4z',
  image: 'M4 5h16v14H4zM4 15l5-4 4 3 3-2 4 3'
}

export function Palette({
  allowedTypes = ['text', 'button', 'image'],
  onAdd
}: {
  allowedTypes?: string[]
  onAdd: (type: NodeType) => void
}) {
  const items = PALETTE_ITEMS.filter((item) => allowedTypes.includes(item.type))
  return (
    <div className="space-y-2.5">
      {items.map((item) => (
        <Draggable
          key={item.type}
          type={item.type}
          label={item.label}
          description={item.description}
          onAdd={onAdd}
        />
      ))}
    </div>
  )
}

function Draggable({
  type,
  label,
  description,
  onAdd
}: {
  type: NodeType
  label: string
  description: string
  onAdd: (type: NodeType) => void
}) {
  const { listeners, setNodeRef, isDragging } = useDraggable({
    id: `palette-${type}`,
    data: { type }
  })
  return (
    <div
      className={
        'group flex items-center gap-2 rounded-xl border border-line/10 bg-surface/[0.02] p-1.5 pl-3 transition hover:border-line/20 hover:bg-surface/[0.05] ' +
        (isDragging ? 'opacity-60 ring-2 ring-indigo-400/50' : '')
      }
    >
      {/* Pointer users drag this surface; keyboard users use the Add button. */}
      <div
        ref={setNodeRef}
        {...listeners}
        className="flex min-w-0 flex-1 cursor-grab items-center gap-3 active:cursor-grabbing"
      >
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-indigo-500/20 to-fuchsia-500/20 text-indigo-300 ring-1 ring-inset ring-line/10">
          <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden="true">
            <path
              d={icons[type]}
              stroke="currentColor"
              strokeWidth="1.6"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </span>
        <span className="min-w-0">
          <span className="block text-sm font-medium text-slate-100">{label}</span>
          <span className="block truncate text-xs text-slate-400">{description}</span>
        </span>
      </div>
      <button
        type="button"
        onPointerDown={(event) => event.stopPropagation()}
        onClick={() => onAdd(type)}
        aria-label={`Add ${label} block`}
        className="grid h-8 w-8 shrink-0 place-items-center rounded-lg border border-line/10 text-slate-300 opacity-0 transition hover:border-indigo-400/40 hover:text-indigo-200 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/60 group-hover:opacity-100 group-focus-within:opacity-100"
      >
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden="true">
          <path
            d="M12 5v14M5 12h14"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      </button>
    </div>
  )
}
