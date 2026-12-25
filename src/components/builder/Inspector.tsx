'use client'
import { useRef, useState, type ChangeEvent } from 'react'
import { ALLOWED_IMAGE_TYPES, MAX_UPLOAD_BYTES } from '@/lib/validation'
import {
  getBlockSpec,
  type BlockField,
  type BuilderEntry,
  type BuilderNode,
  type BuilderNodeProps
} from './types'

type OnChange = (id: string, patch: Partial<BuilderNodeProps>) => void
type FieldValue = string | string[] | BuilderEntry[]

export function Inspector({ node, onChange }: { node: BuilderNode | null; onChange: OnChange }) {
  if (!node) {
    return (
      <p className="rounded-xl border border-dashed border-line/10 px-4 py-8 text-center text-sm text-slate-500">
        Select a block on the canvas to edit its content.
      </p>
    )
  }

  const spec = getBlockSpec(node.type)

  return (
    <div className="space-y-4">
      <span className="inline-flex rounded-md bg-surface/5 px-2 py-0.5 text-[11px] uppercase tracking-wide text-slate-400">
        {spec.label}
      </span>

      {spec.fields.length === 0 ? (
        <p className="text-sm text-slate-500">This block has no options.</p>
      ) : (
        spec.fields.map((field) => (
          <Field key={field.key} field={field} node={node} onChange={onChange} />
        ))
      )}
    </div>
  )
}

function Field({
  field,
  node,
  onChange
}: {
  field: BlockField
  node: BuilderNode
  onChange: OnChange
}) {
  const value = node.props?.[field.key]
  const set = (next: FieldValue) =>
    onChange(node.id, { [field.key]: next } as Partial<BuilderNodeProps>)

  if (field.kind === 'entries') {
    const entries = Array.isArray(value) ? (value as BuilderEntry[]) : []
    const inputs = field.entryFields ?? ['title', 'body']
    const labels = field.entryLabels ?? {}
    const titleLabel = labels.title ?? 'Title'
    const updateEntry = (index: number, patch: Partial<BuilderEntry>) =>
      set(entries.map((entry, i) => (i === index ? { ...entry, ...patch } : entry)))
    return (
      <div className="space-y-2.5">
        <span className="block text-sm text-slate-300">{field.label}</span>
        {entries.length === 0 && (
          <p className="text-xs text-slate-500">No entries yet. Add the first one below.</p>
        )}
        {entries.map((entry, index) => (
          <div
            key={index}
            className="space-y-2 rounded-xl border border-line/10 bg-surface/[0.02] p-2.5"
          >
            <div className="flex items-center gap-2">
              {inputs.includes('title') && (
                <input
                  className="field h-8 min-w-0 flex-1 px-2 py-1 text-xs"
                  value={entry.title ?? ''}
                  aria-label={`${titleLabel} ${index + 1}`}
                  placeholder={titleLabel}
                  onChange={(e) => updateEntry(index, { title: e.target.value })}
                />
              )}
              {inputs.includes('meta') && (
                <input
                  className="field h-8 w-28 shrink-0 px-2 py-1 text-xs"
                  value={entry.meta ?? ''}
                  aria-label={`${labels.meta ?? 'Meta'} ${index + 1}`}
                  placeholder={labels.meta ?? 'Meta'}
                  onChange={(e) => updateEntry(index, { meta: e.target.value })}
                />
              )}
              <button
                type="button"
                aria-label={`Remove ${titleLabel} ${index + 1}`}
                title="Remove"
                onClick={() => set(entries.filter((_, i) => i !== index))}
                className="grid h-7 w-7 shrink-0 place-items-center rounded-md border border-line/10 text-slate-400 transition hover:border-rose-400/40 hover:text-rose-300"
              >
                ×
              </button>
            </div>
            {inputs.includes('body') && (
              <textarea
                className="field min-h-[3.5rem] resize-y px-2 py-1.5 text-xs"
                value={entry.body ?? ''}
                aria-label={`${labels.body ?? 'Body'} ${index + 1}`}
                placeholder={labels.body ?? 'Body'}
                onChange={(e) => updateEntry(index, { body: e.target.value })}
              />
            )}
            {inputs.includes('points') && (
              <textarea
                className="field min-h-[4.5rem] resize-y px-2 py-1.5 text-xs"
                value={(entry.points ?? []).join('\n')}
                aria-label={`${labels.points ?? 'Points'} ${index + 1}`}
                placeholder={labels.points ?? 'Points (one per line)'}
                onChange={(e) =>
                  updateEntry(index, {
                    points: e.target.value.split('\n').slice(0, 12)
                  })
                }
              />
            )}
          </div>
        ))}
        <button
          type="button"
          onClick={() => set([...entries, { title: '', meta: '', body: '', points: [] }])}
          className="w-full rounded-xl border border-dashed border-line/15 px-3 py-2 text-xs text-slate-300 transition hover:border-indigo-400/40 hover:text-indigo-200"
        >
          + Add {field.label.toLowerCase().replace(/s$/, '')}
        </button>
      </div>
    )
  }

  if (field.kind === 'image') {
    const src = typeof value === 'string' ? value : ''
    return (
      <>
        <ImageUpload onUploaded={(url) => set(url)} />
        <label className="block space-y-1.5">
          <span className="text-sm text-slate-300">{field.label}</span>
          <input
            className="field"
            value={src}
            onChange={(e) => set(e.target.value)}
            placeholder="https://…"
          />
        </label>
      </>
    )
  }

  if (field.kind === 'list') {
    const items = Array.isArray(value) ? value.join('\n') : ''
    return (
      <label className="block space-y-1.5">
        <span className="text-sm text-slate-300">{field.label}</span>
        <textarea
          className="field min-h-[6rem] resize-y"
          value={items}
          onChange={(e) => set(e.target.value.split('\n').filter((line) => line.trim() !== ''))}
        />
      </label>
    )
  }

  if (field.kind === 'select') {
    const selected = typeof value === 'string' ? value : (field.options?.[0]?.value ?? '')
    return (
      <label className="block space-y-1.5">
        <span className="text-sm text-slate-300">{field.label}</span>
        <select className="field" value={selected} onChange={(e) => set(e.target.value)}>
          {field.options?.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
    )
  }

  const text = typeof value === 'string' ? value : ''

  if (field.kind === 'textarea') {
    return (
      <label className="block space-y-1.5">
        <span className="text-sm text-slate-300">{field.label}</span>
        <textarea
          className="field min-h-[7rem] resize-y"
          value={text}
          placeholder={field.placeholder}
          onChange={(e) => set(e.target.value)}
        />
      </label>
    )
  }

  return (
    <label className="block space-y-1.5">
      <span className="text-sm text-slate-300">{field.label}</span>
      <input
        className="field"
        value={text}
        placeholder={field.placeholder}
        onChange={(e) => set(e.target.value)}
      />
    </label>
  )
}

const MAX_UPLOAD_MB = MAX_UPLOAD_BYTES / 1024 / 1024

function ImageUpload({ onUploaded }: { onUploaded: (url: string) => void }) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function onFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    // Reset so selecting the same file again still fires a change event.
    event.target.value = ''
    if (!file) return

    setError('')
    if (!(ALLOWED_IMAGE_TYPES as readonly string[]).includes(file.type)) {
      setError(`Unsupported image type. Use ${ALLOWED_IMAGE_TYPES.join(', ')}.`)
      return
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      setError(`Image must be ${MAX_UPLOAD_MB} MB or smaller.`)
      return
    }

    setBusy(true)
    try {
      const body = new FormData()
      body.append('file', file)
      const res = await fetch('/api/uploads', { method: 'POST', body })
      const data = (await res.json().catch(() => null)) as {
        asset?: { url?: string }
        error?: string
      } | null
      if (!res.ok || !data?.asset?.url) {
        setError(data?.error ?? 'Upload failed.')
        return
      }
      onUploaded(data.asset.url)
    } catch {
      setError('Upload failed. Check your connection and try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="space-y-2">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={busy}
        className="w-full rounded-xl border border-dashed border-line/15 px-4 py-2.5 text-sm text-slate-300 transition hover:border-indigo-400/40 hover:text-indigo-200 disabled:pointer-events-none disabled:opacity-60"
      >
        {busy ? 'Uploading…' : 'Upload image'}
      </button>
      <input
        ref={inputRef}
        type="file"
        accept={ALLOWED_IMAGE_TYPES.join(',')}
        className="sr-only"
        aria-label="Upload image"
        onChange={onFile}
      />
      {error && <p className="text-xs text-rose-300">{error}</p>}
    </div>
  )
}
