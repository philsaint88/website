'use client'
import { useRef, useState, type ChangeEvent } from 'react'
import { ALLOWED_IMAGE_TYPES, MAX_UPLOAD_BYTES } from '@/lib/validation'
import { getBlockSpec, type BlockField, type BuilderNode, type BuilderNodeProps } from './types'

type OnChange = (id: string, patch: Partial<BuilderNodeProps>) => void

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
  const set = (next: string | string[]) => onChange(node.id, { [field.key]: next })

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
