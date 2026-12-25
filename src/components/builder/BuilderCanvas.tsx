'use client'
import type { ButtonHTMLAttributes, KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react'
import Link from 'next/link'
import { useDroppable } from '@dnd-kit/core'
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import clsx from 'clsx'
import { BlockView } from './BlockView'
import { getBlockSpec, siteThemeStyle, type BuilderNode, type BuilderNodeProps } from './types'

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
      style={siteThemeStyle(nodes)}
      className={clsx(
        'light min-h-[24rem] space-y-3 rounded-2xl border border-dashed bg-ink-900/70 p-4 text-slate-200 transition',
        isOver ? 'border-indigo-400/60 bg-indigo-500/[0.06]' : 'border-line/10'
      )}
    >
      {nodes.length === 0 ? (
        <div className="flex h-full min-h-[30rem] flex-col items-center justify-center gap-5 rounded-xl bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,.09),transparent_56%)] px-6 py-12 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-br from-indigo-400/20 to-violet-500/10 text-indigo-200 ring-1 ring-inset ring-indigo-300/20">
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
              <path
                d="M4 6h16M4 12h10M4 18h16"
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
            </svg>
          </span>
          <div className="max-w-lg">
            <h3 className="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              Give every page a clear point of view.
            </h3>
            <p className="mx-auto mt-3 max-w-md text-sm leading-6 text-slate-400">
              Choose a complete multi-page starting point, then tailor the pages, sections and
              imagery to your business.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/templates"
              className="inline-flex min-h-11 items-center rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-5 text-sm font-semibold text-white shadow-lg shadow-indigo-950/30 transition hover:-translate-y-0.5 hover:from-indigo-400 hover:to-violet-400"
            >
              Explore multi-page templates
            </Link>
            <a
              href="#block-library"
              className="inline-flex min-h-11 items-center rounded-xl border border-line/15 px-4 text-sm font-medium text-slate-300 transition hover:border-line/30 hover:text-white"
            >
              Build with sections
            </a>
          </div>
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
