'use client'
import type { ButtonHTMLAttributes, KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react'
import { useDroppable } from '@dnd-kit/core'
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import clsx from 'clsx'
import { BlockView } from './BlockView'
import { getBlockSpec, type BuilderNode, type BuilderNodeProps } from './types'

export function BuilderCanvas({
  nodes,
  selectedId,
  editingId,
  onSelect,
  onRemove,
  onMove,
  onDuplicate,
  onStartEdit,
  onEndEdit,
  onInlineChange
}: {
  nodes: BuilderNode[]
  selectedId: string | null
  editingId: string | null
  onSelect: (id: string) => void
  onRemove: (id: string) => void
  onMove: (id: string, direction: -1 | 1) => void
  onDuplicate: (id: string) => void
  onStartEdit: (id: string) => void
  onEndEdit: () => void
  onInlineChange: (id: string, patch: Partial<BuilderNodeProps>) => void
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
        <SortableContext
          items={nodes.map((node) => node.id)}
          strategy={verticalListSortingStrategy}
        >
          {nodes.map((node, index) => (
            <SortableBlock
              key={node.id}
              node={node}
              index={index}
              total={nodes.length}
              selected={selectedId === node.id}
              editing={editingId === node.id}
              onSelect={onSelect}
              onRemove={onRemove}
              onMove={onMove}
              onDuplicate={onDuplicate}
              onStartEdit={onStartEdit}
              onEndEdit={onEndEdit}
              onInlineChange={onInlineChange}
            />
          ))}
        </SortableContext>
      )}
    </div>
  )
}

/** A single draggable canvas block: select it, edit it, move it, remove it. */
function SortableBlock({
  node,
  index,
  total,
  selected,
  editing,
  onSelect,
  onRemove,
  onMove,
  onDuplicate,
  onStartEdit,
  onEndEdit,
  onInlineChange
}: {
  node: BuilderNode
  index: number
  total: number
  selected: boolean
  editing: boolean
  onSelect: (id: string) => void
  onRemove: (id: string) => void
  onMove: (id: string, direction: -1 | 1) => void
  onDuplicate: (id: string) => void
  onStartEdit: (id: string) => void
  onEndEdit: () => void
  onInlineChange: (id: string, patch: Partial<BuilderNodeProps>) => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: node.id
  })
  const spec = getBlockSpec(node.type)
  const inlineEditable = Boolean(spec.inline)

  return (
    <div
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={clsx('group/block relative', isDragging && 'z-10 opacity-70')}
    >
      <div
        {...(editing
          ? {}
          : {
              role: 'button',
              tabIndex: 0,
              'aria-pressed': selected,
              'aria-label': `Select ${spec.label} block`,
              onClick: () => onSelect(node.id),
              onDoubleClick: () => {
                onSelect(node.id)
                if (inlineEditable) onStartEdit(node.id)
              },
              onKeyDown: (event: ReactKeyboardEvent) => {
                if (event.key !== 'Enter' && event.key !== ' ') return
                event.preventDefault()
                if (selected && inlineEditable) onStartEdit(node.id)
                else onSelect(node.id)
              }
            })}
        className={clsx(
          'rounded-xl border p-4 transition focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/60',
          selected
            ? 'border-indigo-400/60 bg-surface/[0.04] ring-1 ring-indigo-400/40'
            : 'border-line/10 hover:border-line/25'
        )}
      >
        <span className="pointer-events-none absolute left-3 top-3 hidden rounded-md bg-ink-900/80 px-1.5 py-0.5 text-[10px] uppercase tracking-wide text-slate-400 group-hover/block:inline group-focus-within/block:inline">
          {spec.label}
        </span>
        <BlockView
          node={node}
          surface="editor"
          edit={{
            active: editing,
            onChange: (patch) => onInlineChange(node.id, patch),
            onEnd: onEndEdit
          }}
        />
      </div>

      <div
        className={clsx(
          'absolute right-2 top-2 flex items-center gap-0.5 rounded-lg border border-line/10 bg-ink-900/95 p-0.5 shadow-lg transition',
          selected || editing
            ? 'opacity-100'
            : 'opacity-0 group-hover/block:opacity-100 group-focus-within/block:opacity-100'
        )}
      >
        <IconButton
          label={`Drag to reorder ${spec.label} block`}
          className="cursor-grab active:cursor-grabbing"
          {...attributes}
          {...listeners}
        >
          <path
            d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          />
        </IconButton>
        <IconButton
          label={`Move ${spec.label} block up`}
          onClick={() => onMove(node.id, -1)}
          disabled={index === 0}
        >
          <path
            d="M12 19V5m0 0-6 6m6-6 6 6"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </IconButton>
        <IconButton
          label={`Move ${spec.label} block down`}
          onClick={() => onMove(node.id, 1)}
          disabled={index === total - 1}
        >
          <path
            d="M12 5v14m0 0 6-6m-6 6-6-6"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </IconButton>
        <IconButton label={`Duplicate ${spec.label} block`} onClick={() => onDuplicate(node.id)}>
          <path
            d="M9 9h10v10H9zM5 15V5h10"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </IconButton>
        <IconButton
          label={`Remove ${spec.label} block`}
          tone="danger"
          onClick={() => onRemove(node.id)}
        >
          <path
            d="M6 6l12 12M18 6L6 18"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </IconButton>
      </div>
    </div>
  )
}

function IconButton({
  label,
  children,
  className,
  tone = 'neutral',
  ...rest
}: {
  label: string
  children: ReactNode
  className?: string
  tone?: 'neutral' | 'danger'
} & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={clsx(
        'grid h-7 w-7 place-items-center rounded-md text-slate-400 transition hover:bg-surface/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/60 disabled:pointer-events-none disabled:opacity-30',
        tone === 'danger' ? 'hover:text-rose-300' : 'hover:text-slate-100',
        className
      )}
      {...rest}
    >
      <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden="true">
        {children}
      </svg>
    </button>
  )
}
