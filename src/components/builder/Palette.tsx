'use client'
import { useMemo, useState } from 'react'
import { useDraggable } from '@dnd-kit/core'
import { PALETTE_ITEMS, getBlockSpec, type NodeType } from './types'

const BLOCK_GROUPS: { label: string; types: NodeType[] }[] = [
  { label: 'Navigation & openings', types: ['navbar', 'hero', 'announcement'] },
  {
    label: 'Content & media',
    types: ['heading', 'text', 'image', 'video', 'gallery', 'split', 'list', 'quote']
  },
  {
    label: 'Services & people',
    types: ['logos', 'features', 'stats', 'testimonials', 'team', 'steps']
  },
  { label: 'Sales & contact', types: ['pricing', 'faq', 'cta', 'contact', 'button'] },
  { label: 'Page endings & spacing', types: ['footer', 'divider', 'spacer'] }
]

export function Palette({
  allowedTypes,
  onAdd
}: {
  allowedTypes?: string[]
  onAdd: (type: NodeType) => void
}) {
  const [query, setQuery] = useState('')
  const items = useMemo(() => {
    const term = query.trim().toLowerCase()
    return PALETTE_ITEMS.filter((item) => !allowedTypes || allowedTypes.includes(item.type)).filter(
      (item) => {
        if (!term) return true
        const group =
          BLOCK_GROUPS.find((candidate) => candidate.types.includes(item.type))?.label ?? ''
        return `${item.label} ${item.description} ${group}`.toLowerCase().includes(term)
      }
    )
  }, [allowedTypes, query])
  return (
    <div className="space-y-4">
      <label className="relative block">
        <span className="sr-only">Search blocks</span>
        <svg
          viewBox="0 0 24 24"
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500"
          fill="none"
          aria-hidden="true"
        >
          <circle cx="10.8" cy="10.8" r="6.3" stroke="currentColor" strokeWidth="1.7" />
          <path d="m15.5 15.5 4 4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
        </svg>
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Find a section…"
          className="field h-11 w-full rounded-xl pl-9 pr-3 text-sm"
        />
      </label>
      {BLOCK_GROUPS.map((group) => {
        const groupedItems = items.filter((item) => group.types.includes(item.type))
        if (!groupedItems.length) return null
        return (
          <section key={group.label} aria-label={group.label} className="space-y-2">
            <h3 className="px-1 text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
              {group.label}
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {groupedItems.map((item) => (
                <Draggable
                  key={item.type}
                  type={item.type}
                  label={item.label}
                  description={item.description}
                  onAdd={onAdd}
                />
              ))}
            </div>
          </section>
        )
      })}
      {items.length === 0 && (
        <div className="rounded-xl border border-dashed border-line/10 px-3 py-5 text-center">
          <p className="text-sm font-medium text-slate-300">No sections found</p>
          <p className="mt-1 text-xs text-slate-500">Try another word or browse the categories.</p>
        </div>
      )}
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
        'group relative flex min-h-[6.5rem] flex-col items-stretch justify-between overflow-hidden rounded-xl border border-line/10 bg-gradient-to-br from-surface/[0.055] to-surface/[0.015] p-2.5 transition hover:-translate-y-0.5 hover:border-indigo-300/30 hover:from-indigo-400/[0.09] hover:to-surface/[0.025] hover:shadow-lg hover:shadow-indigo-950/20 ' +
        (isDragging ? 'opacity-60 ring-2 ring-indigo-400/50' : '')
      }
    >
      {/* Pointer users drag this surface; keyboard users use the Add button. */}
      <div
        ref={setNodeRef}
        {...listeners}
        className="flex min-w-0 flex-1 cursor-grab flex-col items-stretch gap-2 active:cursor-grabbing"
      >
        <span className="relative block h-[4.5rem] overflow-hidden rounded-lg border border-line/10 bg-[#10131b]">
          <BlockThumbnail type={type} />
        </span>
        <span className="flex min-w-0 items-center gap-2 pr-6">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-gradient-to-br from-indigo-500/20 to-fuchsia-500/20 text-indigo-300 ring-1 ring-inset ring-line/10">
            <svg viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" aria-hidden="true">
              <path
                d={getBlockSpec(type).icon}
                stroke="currentColor"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span className="min-w-0">
            <span className="block truncate text-xs font-semibold leading-4 text-slate-100">
              {label}
            </span>
            <span className="mt-0.5 block truncate text-[10px] leading-4 text-slate-400">
              {description}
            </span>
          </span>
        </span>
      </div>
      <button
        type="button"
        onPointerDown={(event) => event.stopPropagation()}
        onClick={() => onAdd(type)}
        aria-label={`Add ${label} block`}
        className="absolute right-2 top-2 grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-line/10 bg-ink-950/60 text-slate-300 opacity-80 transition hover:border-indigo-400/40 hover:text-indigo-200 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/60 group-hover:opacity-100 group-focus-within:opacity-100"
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

function BlockThumbnail({ type }: { type: NodeType }) {
  const line = 'h-1 rounded-full bg-white/20'
  const accent = 'h-1 rounded-full bg-indigo-300/60'
  const photo = 'rounded-sm bg-gradient-to-br from-indigo-300/20 via-slate-300/10 to-amber-200/10'
  const columns = (kind: 'text' | 'image' = 'text') => (
    <span className="grid h-full grid-cols-3 gap-1.5 p-2.5">
      {[0, 1, 2].map((item) => (
        <span key={item} className="flex min-w-0 flex-col gap-1.5">
          {kind === 'image' && <span className={`h-5 ${photo}`} />}
          <span className={`${line} w-4/5`} />
          <span className={`${line} w-full opacity-60`} />
          <span className={`${line} w-3/5 opacity-40`} />
        </span>
      ))}
    </span>
  )
  return (
    <span className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
      {type === 'navbar' && (
        <span className="flex h-full items-center justify-between px-3">
          <span className="h-2 w-11 rounded-sm bg-white/50" />
          <span className="flex gap-2">
            <span className={`${line} w-5`} />
            <span className={`${line} w-5`} />
            <span className={`${line} w-5`} />
          </span>
        </span>
      )}
      {type === 'hero' && (
        <span className="grid h-full grid-cols-[1.05fr_.95fr] items-center gap-2 p-2.5">
          <span className="flex flex-col gap-1.5">
            <span className={`${accent} w-1/3`} />
            <span className={`${line} h-1.5 w-5/6`} />
            <span className={`${line} h-1.5 w-2/3`} />
            <span className={`${line} w-full opacity-50`} />
            <span className="mt-1 h-2.5 w-9 rounded-sm bg-indigo-400/70" />
          </span>
          <span className={`h-full ${photo}`} />
        </span>
      )}
      {type === 'announcement' && (
        <span className="flex h-full items-center gap-2 px-3">
          <span className="h-2 w-2 rounded-full bg-indigo-300/70" />
          <span className={`${line} w-2/3`} />
          <span className="ml-auto h-2.5 w-8 rounded-sm bg-indigo-300/50" />
        </span>
      )}
      {type === 'heading' && (
        <span className="flex h-full flex-col justify-center gap-2 px-3">
          <span className={`${accent} w-1/4`} />
          <span className={`${line} h-1.5 w-2/3`} />
        </span>
      )}
      {type === 'text' && (
        <span className="flex h-full flex-col justify-center gap-1.5 px-3">
          {[0, 1, 2, 3].map((i) => (
            <span
              key={i}
              className={`${line} ${i === 3 ? 'w-1/2' : i === 0 ? 'w-5/6' : 'w-full'}`}
            />
          ))}
        </span>
      )}
      {type === 'image' && <span className={`m-2.5 block h-[calc(100%-1.25rem)] ${photo}`} />}
      {type === 'video' && (
        <span className={`m-2.5 grid h-[calc(100%-1.25rem)] place-items-center ${photo}`}>
          <span className="grid h-6 w-6 place-items-center rounded-full bg-white/80">
            <span className="ml-0.5 h-0 w-0 border-y-[4px] border-l-[6px] border-y-transparent border-l-slate-900" />
          </span>
        </span>
      )}
      {type === 'list' && (
        <span className="flex h-full flex-col justify-center gap-2 px-3">
          {[0, 1, 2].map((i) => (
            <span key={i} className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-indigo-300/60" />
              <span className={`${line} ${i === 2 ? 'w-1/2' : 'w-3/4'}`} />
            </span>
          ))}
        </span>
      )}
      {type === 'quote' && (
        <span className="flex h-full items-center gap-2 px-3">
          <span className="text-lg leading-none text-indigo-300/70">“</span>
          <span className="flex flex-1 flex-col gap-1.5">
            <span className={`${line} w-full`} />
            <span className={`${line} w-4/5`} />
            <span className={`${accent} mt-1 w-1/3`} />
          </span>
        </span>
      )}
      {['features', 'team', 'logos', 'gallery', 'testimonials'].includes(type) &&
        columns(type === 'gallery' || type === 'team' ? 'image' : 'text')}
      {type === 'stats' && (
        <span className="grid h-full grid-cols-3 gap-2 p-3">
          {[0, 1, 2].map((i) => (
            <span key={i} className="flex flex-col justify-center gap-1">
              <span className={`${accent} h-2 w-3/4`} />
              <span className={`${line} w-5/6`} />
            </span>
          ))}
        </span>
      )}
      {type === 'steps' && (
        <span className="grid h-full grid-cols-3 gap-2 p-3">
          <span className="absolute left-5 right-5 top-1/2 h-px bg-white/10" />
          {[0, 1, 2].map((i) => (
            <span key={i} className="z-10 flex flex-col gap-2">
              <span className="grid h-4 w-4 place-items-center rounded-full border border-indigo-300/50 bg-[#10131b] text-[7px] text-indigo-200">
                {i + 1}
              </span>
              <span className={`${line} w-full`} />
              <span className={`${line} w-3/4 opacity-50`} />
            </span>
          ))}
        </span>
      )}
      {type === 'split' && (
        <span className="grid h-full grid-cols-2 gap-2 p-2.5">
          <span className={`h-full ${photo}`} />
          <span className="flex flex-col justify-center gap-1.5">
            <span className={`${accent} w-1/2`} />
            <span className={`${line} h-1.5 w-full`} />
            <span className={`${line} w-5/6 opacity-60`} />
            <span className="mt-1 h-2.5 w-9 rounded-sm bg-indigo-400/70" />
          </span>
        </span>
      )}
      {type === 'contact' && (
        <span className="grid h-full grid-cols-3 gap-2 p-3">
          {[0, 1, 2].map((i) => (
            <span key={i} className="flex flex-col justify-center gap-1.5">
              <span className="h-3 w-3 rounded-full bg-indigo-300/40" />
              <span className={`${line} w-full`} />
              <span className={`${line} w-2/3 opacity-50`} />
            </span>
          ))}
        </span>
      )}
      {type === 'pricing' && (
        <span className="grid h-full grid-cols-3 gap-1.5 p-2.5">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className={`flex flex-col gap-1.5 rounded-sm border p-1.5 ${i === 1 ? 'border-indigo-300/40 bg-indigo-300/[0.08]' : 'border-white/10'}`}
            >
              <span className={`${line} w-3/4`} />
              <span className={`${accent} h-1.5 w-1/2`} />
              <span className={`${line} w-full opacity-50`} />
              <span className="mt-auto h-2 rounded-sm bg-white/10" />
            </span>
          ))}
        </span>
      )}
      {type === 'faq' && (
        <span className="flex h-full flex-col justify-center gap-2 px-3">
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className="flex items-center justify-between border-b border-white/10 pb-1"
            >
              <span className={`${line} w-3/4`} />
              <span className="text-[8px] text-white/40">+</span>
            </span>
          ))}
        </span>
      )}
      {type === 'cta' && (
        <span className="m-2.5 flex h-[calc(100%-1.25rem)] items-center justify-between rounded-sm bg-indigo-400/[0.10] px-3">
          <span className="flex w-2/3 flex-col gap-1.5">
            <span className={`${line} h-1.5 w-full`} />
            <span className={`${line} w-3/4 opacity-50`} />
          </span>
          <span className="h-3 w-10 rounded-sm bg-indigo-300/60" />
        </span>
      )}
      {type === 'button' && (
        <span className="grid h-full place-items-center">
          <span className="h-4 w-14 rounded-sm bg-indigo-300/70" />
        </span>
      )}
      {type === 'footer' && (
        <span className="flex h-full flex-col justify-end gap-2 border-t border-white/10 p-3">
          <span className={`${line} w-1/3`} />
          <span className="flex gap-2">
            <span className={`${line} w-5`} />
            <span className={`${line} w-5`} />
            <span className={`${line} w-5`} />
          </span>
        </span>
      )}
      {type === 'divider' && (
        <span className="grid h-full place-items-center px-3">
          <span className="h-px w-full bg-white/25" />
        </span>
      )}
      {type === 'spacer' && (
        <span className="grid h-full place-items-center">
          <span className="h-8 border-l border-dashed border-white/30" />
        </span>
      )}
    </span>
  )
}
