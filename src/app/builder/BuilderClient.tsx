'use client'
import { useRef, useState } from 'react'
import Link from 'next/link'
import {
  DndContext,
  PointerSensor,
  useSensor,
  useSensors,
  type DragEndEvent
} from '@dnd-kit/core'
import clsx from 'clsx'
import { Palette } from '@/components/builder/Palette'
import { BuilderCanvas } from '@/components/builder/BuilderCanvas'
import { Preview } from '@/components/builder/Preview'
import { createNode, type BuilderNode, type BuilderNodeProps, type NodeType } from '@/components/builder/types'
import { savePage, publishSite, unpublishSite, restoreVersion } from './actions'

type Status = 'idle' | 'saving' | 'saved' | 'error'

type VersionSummary = { id: string; version: number; createdAt: string }

export function BuilderClient({
  initialNodes,
  siteId,
  allowedTypes,
  slug,
  published,
  publishedAt,
  versions
}: {
  initialNodes: BuilderNode[]
  siteId?: string
  allowedTypes: string[]
  slug: string | null
  published: boolean
  publishedAt: string | null
  versions: VersionSummary[]
}) {
  const [nodes, setNodes] = useState<BuilderNode[]>(initialNodes)
  const [selectedId, setSelectedId] = useState<string | null>(initialNodes[0]?.id ?? null)
  const [status, setStatus] = useState<Status>('idle')
  const [saveError, setSaveError] = useState('')
  const [previewOpen, setPreviewOpen] = useState(false)
  const [isPublished, setIsPublished] = useState(published)
  const [liveSlug, setLiveSlug] = useState<string | null>(slug)
  const [history, setHistory] = useState<VersionSummary[]>(versions)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  // Tracks the active site id, including one created on the first save of a new site.
  const siteIdRef = useRef(siteId)

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }))

  async function saveNow(next: BuilderNode[]): Promise<boolean> {
    if (timer.current) clearTimeout(timer.current)
    setStatus('saving')
    setSaveError('')
    const result = await savePage({ siteId: siteIdRef.current, nodes: next })
    if (result.ok) {
      siteIdRef.current = result.siteId
      setStatus('saved')
      return true
    }
    setSaveError(result.error)
    setStatus('error')
    return false
  }

  function persist(next: BuilderNode[]) {
    setStatus('saving')
    setSaveError('')
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      void saveNow(next)
    }, 600)
  }

  function update(next: BuilderNode[]) {
    setNodes(next)
    persist(next)
  }

  function onDragEnd(event: DragEndEvent) {
    const type = event.active?.data?.current?.type as NodeType | undefined
    if (event.over?.id === 'canvas' && type) {
      const node = createNode(type)
      update([...nodes, node])
      setSelectedId(node.id)
    }
  }

  function removeNode(id: string) {
    update(nodes.filter((n) => n.id !== id))
    if (selectedId === id) setSelectedId(null)
  }

  function setProps(id: string, patch: Partial<BuilderNodeProps>) {
    update(nodes.map((n) => (n.id === id ? { ...n, props: { ...n.props, ...patch } } : n)))
  }

  async function onPublish() {
    const id = siteIdRef.current
    if (!id) {
      setNotice({ tone: 'error', text: 'Add a block first so the site can be saved.' })
      return
    }
    setNotice(null)
    setBusy(true)
    try {
      const saved = await saveNow(nodes)
      if (!saved) {
        setNotice({ tone: 'error', text: saveError || 'Save failed before publishing.' })
        return
      }
      const result = await publishSite({ siteId: id })
      if (result.ok) {
        setIsPublished(true)
        setLiveSlug(result.slug)
        setHistory((prev) => [
          { id: `pending-${result.slug}`, version: (prev[0]?.version ?? 0) + 1, createdAt: new Date().toISOString() },
          ...prev
        ])
        setNotice({ tone: 'ok', text: 'Your site is live.' })
      } else {
        setNotice({ tone: 'error', text: result.error })
      }
    } finally {
      setBusy(false)
    }
  }

  async function onUnpublish() {
    const id = siteIdRef.current
    if (!id) return
    setNotice(null)
    setBusy(true)
    try {
      const result = await unpublishSite({ siteId: id })
      if (result.ok) {
        setIsPublished(false)
        setNotice({ tone: 'ok', text: 'Your site is no longer public.' })
      } else {
        setNotice({ tone: 'error', text: result.error })
      }
    } finally {
      setBusy(false)
    }
  }

  async function onRestore(versionId: string) {
    const id = siteIdRef.current
    if (!id) return
    setNotice(null)
    setBusy(true)
    try {
      const result = await restoreVersion({ siteId: id, versionId })
      if (result.ok) {
        setNodes(result.nodes)
        setSelectedId(result.nodes[0]?.id ?? null)
        setStatus('saved')
        setNotice({ tone: 'ok', text: 'Restored to draft. Publish to make it live.' })
      } else {
        setNotice({ tone: 'error', text: result.error })
      }
    } finally {
      setBusy(false)
    }
  }

  const selected = nodes.find((n) => n.id === selectedId) ?? null

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Builder</h1>
          <p className="mt-1 text-sm text-slate-400">Drag blocks onto the canvas and fine-tune them on the right.</p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span
            className={clsx(
              'inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs',
              status === 'saved'
                ? 'border-emerald-400/20 bg-emerald-500/10 text-emerald-300'
                : status === 'error'
                  ? 'border-rose-400/20 bg-rose-500/10 text-rose-200'
                  : 'border-white/10 bg-white/5 text-slate-400'
            )}
          >
            <span
              className={clsx(
                'h-1.5 w-1.5 rounded-full',
                status === 'saving'
                  ? 'animate-pulse bg-amber-400'
                  : status === 'saved'
                    ? 'bg-emerald-400'
                    : status === 'error'
                      ? 'bg-rose-400'
                      : 'bg-slate-500'
              )}
            />
            {status === 'saving'
              ? 'Saving…'
              : status === 'saved'
                ? 'All changes saved'
                : status === 'error'
                  ? saveError || 'Save failed'
                  : 'Autosave on'}
          </span>
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-white/15 px-3.5 text-sm text-slate-200 transition hover:border-white/25 hover:bg-white/5"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden="true">
              <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z" stroke="currentColor" strokeWidth="1.6" />
              <circle cx="12" cy="12" r="2.5" stroke="currentColor" strokeWidth="1.6" />
            </svg>
            Preview
          </button>

          {isPublished && liveSlug && (
            <Link
              href={`/${liveSlug}`}
              target="_blank"
              className="inline-flex h-9 items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3.5 text-sm text-emerald-200 transition hover:bg-emerald-500/20"
            >
              View live
            </Link>
          )}

          <button
            type="button"
            onClick={onPublish}
            disabled={busy}
            className="inline-flex h-9 items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-4 text-sm font-medium text-white shadow-glow transition hover:from-indigo-400 hover:to-violet-400 disabled:pointer-events-none disabled:opacity-60"
          >
            {busy ? 'Working…' : isPublished ? 'Re-publish' : 'Publish'}
          </button>

          {isPublished && (
            <button
              type="button"
              onClick={onUnpublish}
              disabled={busy}
              className="inline-flex h-9 items-center rounded-xl border border-white/15 px-3.5 text-sm text-slate-300 transition hover:border-white/25 hover:bg-white/5 disabled:pointer-events-none disabled:opacity-60"
            >
              Unpublish
            </button>
          )}
        </div>
      </div>

      {(notice || (isPublished && liveSlug)) && (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          {notice && (
            <span
              className={clsx(
                'rounded-xl border px-3 py-2',
                notice.tone === 'ok'
                  ? 'border-emerald-400/25 bg-emerald-500/10 text-emerald-200'
                  : 'border-rose-400/25 bg-rose-500/10 text-rose-200'
              )}
            >
              {notice.text}
            </span>
          )}
          {isPublished && liveSlug && (
            <span className="text-slate-400">
              Live at{' '}
              <Link href={`/${liveSlug}`} target="_blank" className="text-indigo-300 hover:text-indigo-200">
                /{liveSlug}
              </Link>
              {publishedAt && <> · last published {new Date(publishedAt).toLocaleString()}</>}
            </span>
          )}
        </div>
      )}

      {/* Workspace */}
      <DndContext sensors={sensors} onDragEnd={onDragEnd}>
        <div className="grid gap-6 lg:grid-cols-[16rem_1fr] xl:grid-cols-[16rem_1fr_18rem]">
          <aside className="surface h-max space-y-6 p-4">
            <div>
              <h2 className="mb-3 text-xs font-semibold uppercase tracking-widest text-slate-500">Blocks</h2>
              <Palette allowedTypes={allowedTypes} />
            </div>
            <div className="border-t border-white/5 pt-4">
              <h2 className="mb-3 text-xs font-semibold uppercase tracking-widest text-slate-500">History</h2>
              {history.length === 0 ? (
                <p className="text-xs text-slate-500">Publish to create a restore point.</p>
              ) : (
                <ul className="space-y-1.5">
                  {history.map((v) => (
                    <li
                      key={v.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-white/5 bg-white/[0.02] px-2.5 py-2"
                    >
                      <span className="text-xs text-slate-300">
                        v{v.version}
                        <span className="ml-2 text-slate-500">
                          {new Date(v.createdAt).toLocaleDateString()}
                        </span>
                      </span>
                      <button
                        type="button"
                        onClick={() => onRestore(v.id)}
                        disabled={busy || v.id.startsWith('pending-')}
                        className="rounded-md px-2 py-1 text-[11px] text-indigo-300 transition hover:bg-white/5 disabled:pointer-events-none disabled:opacity-40"
                      >
                        Restore
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </aside>

          <section className="surface p-4">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-widest text-slate-500">Canvas</h2>
            <BuilderCanvas nodes={nodes} selectedId={selectedId} onSelect={setSelectedId} onRemove={removeNode} />
          </section>

          <aside className="surface h-max p-4 xl:sticky xl:top-20">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-widest text-slate-500">Properties</h2>
            <Inspector node={selected} onChange={setProps} />
          </aside>
        </div>
      </DndContext>

      {/* Preview overlay */}
      {previewOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/80 p-4 backdrop-blur-sm">
          <div className="surface w-full max-w-3xl overflow-hidden rounded-4xl p-2 shadow-glow">
            <div className="flex items-center justify-between px-3 py-2.5">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-400/70" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400/70" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/70" />
              </div>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="rounded-lg border border-white/10 px-2.5 py-1 text-xs text-slate-300 transition hover:bg-white/5"
              >
                Close
              </button>
            </div>
            <div className="max-h-[70vh] overflow-auto rounded-2xl bg-ink-900/70 px-8 py-10">
              <Preview nodes={nodes} />
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function Inspector({
  node,
  onChange
}: {
  node: BuilderNode | null
  onChange: (id: string, patch: Partial<BuilderNodeProps>) => void
}) {
  if (!node) {
    return (
      <p className="rounded-xl border border-dashed border-white/10 px-4 py-8 text-center text-sm text-slate-500">
        Select a block on the canvas to edit its content.
      </p>
    )
  }

  return (
    <div className="space-y-4">
      <span className="inline-flex rounded-md bg-white/5 px-2 py-0.5 text-[11px] uppercase tracking-wide text-slate-400">
        {node.type}
      </span>

      {node.type === 'text' && (
        <label className="block space-y-1.5">
          <span className="text-sm text-slate-300">Content</span>
          <textarea
            className="field min-h-[7rem] resize-y"
            value={node.props.content ?? ''}
            onChange={(e) => onChange(node.id, { content: e.target.value })}
          />
        </label>
      )}

      {node.type === 'button' && (
        <label className="block space-y-1.5">
          <span className="text-sm text-slate-300">Label</span>
          <input
            className="field"
            value={node.props.label ?? ''}
            onChange={(e) => onChange(node.id, { label: e.target.value })}
          />
        </label>
      )}

      {node.type === 'image' && (
        <>
          <label className="block space-y-1.5">
            <span className="text-sm text-slate-300">Image URL</span>
            <input
              className="field"
              value={node.props.src ?? ''}
              onChange={(e) => onChange(node.id, { src: e.target.value })}
            />
          </label>
          <label className="block space-y-1.5">
            <span className="text-sm text-slate-300">Alt text</span>
            <input
              className="field"
              value={node.props.alt ?? ''}
              onChange={(e) => onChange(node.id, { alt: e.target.value })}
            />
          </label>
        </>
      )}
    </div>
  )
}
