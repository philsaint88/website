'use client'
import { useDraggable } from '@dnd-kit/core'
import { PALETTE_ITEMS, type NodeType } from './types'

const icons: Record<NodeType, string> = {
  text: 'M4 6h16M4 12h12M4 18h8',
  button: 'M4 8h16v8H4z',
  image: 'M4 5h16v14H4zM4 15l5-4 4 3 3-2 4 3'
}

export function Palette({ allowedTypes = ['text', 'button', 'image'] }: { allowedTypes?: string[] }) {
  const items = PALETTE_ITEMS.filter((item) => allowedTypes.includes(item.type))
  return (
    <div className="space-y-2.5">
      {items.map((item) => (
        <Draggable key={item.type} type={item.type} label={item.label} description={item.description} />
      ))}
    </div>
  )
}

function Draggable({
  type,
  label,
  description
}: {
  type: NodeType
  label: string
  description: string
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: `palette-${type}`,
    data: { type }
  })
  return (
    <div
      ref={setNodeRef}
      {...listeners}
      {...attributes}
      className={
        'group flex cursor-grab items-center gap-3 rounded-xl border border-white/10 bg-white/[0.02] p-3 transition hover:border-white/20 hover:bg-white/[0.05] active:cursor-grabbing ' +
        (isDragging ? 'opacity-60 ring-2 ring-indigo-400/50' : '')
      }
    >
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-indigo-500/20 to-fuchsia-500/20 text-indigo-300 ring-1 ring-inset ring-white/10">
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden="true">
          <path d={icons[type]} stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </span>
      <span className="min-w-0">
        <span className="block text-sm font-medium text-slate-100">{label}</span>
        <span className="block truncate text-xs text-slate-500">{description}</span>
      </span>
      <svg viewBox="0 0 24 24" className="ml-auto h-4 w-4 text-slate-600 transition group-hover:text-slate-400" fill="none" aria-hidden="true">
        <path d="M9 6h.01M9 12h.01M9 18h.01M15 6h.01M15 12h.01M15 18h.01" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
    </div>
  )
}
