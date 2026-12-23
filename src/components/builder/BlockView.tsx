import Image from 'next/image'
import Link from 'next/link'
import clsx from 'clsx'
import { EditableText } from './EditableText'
import { safeHref, safeImageSrc } from '@/lib/safe-url'
import type { BuilderNode, BuilderNodeProps } from './types'

/**
 * Where a block is being drawn. The editor canvas needs compact, subdued
 * styling that sits inside a card; a published page wants full marketing
 * typography. Both share the same markup and copy so they never drift.
 */
export type BlockSurface = 'editor' | 'published'

/**
 * Inline (on-canvas) editing. Only the editor surface honours it, and only for
 * blocks whose spec declares an `inline` field. Secondary fields stay in the
 * inspector.
 */
export type BlockEdit = {
  active: boolean
  onChange: (patch: Partial<BuilderNodeProps>) => void
  onEnd: () => void
}

/** Normalise a YouTube/Vimeo watch URL into an embeddable player URL. */
export function toEmbedUrl(url: string): string | null {
  const trimmed = url.trim()
  if (!trimmed) return null
  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    return null
  }
  const host = parsed.hostname.replace(/^www\./, '')
  if (host === 'youtu.be') {
    const id = parsed.pathname.slice(1)
    return id ? `https://www.youtube.com/embed/${id}` : null
  }
  if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'music.youtube.com') {
    const id = parsed.searchParams.get('v')
    if (id) return `https://www.youtube.com/embed/${id}`
    const match = parsed.pathname.match(/\/(?:embed|shorts)\/([^/]+)/)
    return match ? `https://www.youtube.com/embed/${match[1]}` : null
  }
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const id = parsed.pathname.split('/').filter(Boolean).pop()
    return id ? `https://player.vimeo.com/video/${id}` : null
  }
  return null
}

const SPACER_HEIGHT: Record<string, string> = { sm: 'h-4', md: 'h-8', lg: 'h-16' }

function commit(edit: BlockEdit, patch: Partial<BuilderNodeProps>) {
  edit.onChange(patch)
  edit.onEnd()
}

function ButtonView({
  label,
  href,
  surface,
  edit
}: {
  label: string
  href?: string
  surface: BlockSurface
  edit?: BlockEdit
}) {
  const classes = clsx(
    'inline-flex items-center justify-center rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 font-medium text-white shadow-glow transition hover:from-indigo-400 hover:to-violet-400',
    surface === 'published' ? 'px-6 py-3 text-base' : 'px-4 py-2 text-sm'
  )
  const content =
    edit?.active === true ? (
      <EditableText
        value={label}
        onCommit={(next) => commit(edit, { label: next })}
        onCancel={edit.onEnd}
      />
    ) : (
      label
    )
  // The editor is a preview surface: it never navigates. A published button
  // without a destination (or with an unsafe scheme) is still just a label.
  const target = safeHref(href)
  if (surface === 'editor' || !target) {
    return <span className={classes}>{content}</span>
  }
  if (/^(mailto:|tel:)/i.test(target)) {
    return (
      <a className={classes} href={target}>
        {content}
      </a>
    )
  }
  if (/^https?:\/\//i.test(target)) {
    return (
      <a className={classes} href={target} target="_blank" rel="noopener noreferrer">
        {content}
      </a>
    )
  }
  return (
    <Link className={classes} href={target}>
      {content}
    </Link>
  )
}

export function BlockView({
  node,
  surface = 'published',
  edit
}: {
  node: BuilderNode
  surface?: BlockSurface
  edit?: BlockEdit
}) {
  const props = node.props ?? {}
  const published = surface === 'published'
  const editing = surface === 'editor' && edit?.active === true

  if (node.type === 'heading') {
    const level = props.level ?? 'h2'
    const classes = (
      published
        ? {
            h1: 'text-4xl font-semibold tracking-tight text-strong sm:text-5xl',
            h2: 'text-3xl font-semibold tracking-tight text-strong',
            h3: 'text-2xl font-semibold tracking-tight text-strong'
          }
        : {
            h1: 'text-2xl font-semibold tracking-tight text-slate-100',
            h2: 'text-xl font-semibold tracking-tight text-slate-100',
            h3: 'text-lg font-semibold tracking-tight text-slate-100'
          }
    )[level]
    if (editing && edit) {
      return (
        <EditableText
          value={props.content ?? ''}
          className={classes}
          onCommit={(next) => commit(edit, { content: next })}
          onCancel={edit.onEnd}
        />
      )
    }
    const Tag = level
    return <Tag className={classes}>{props.content ?? 'Heading'}</Tag>
  }

  if (node.type === 'text') {
    const classes = published
      ? 'text-lg leading-relaxed text-slate-300'
      : 'text-sm leading-relaxed text-slate-300'
    if (editing && edit) {
      return (
        <EditableText
          value={props.content ?? ''}
          className={classes}
          multiline
          onCommit={(next) => commit(edit, { content: next })}
          onCancel={edit.onEnd}
        />
      )
    }
    return <p className={classes}>{props.content ?? 'Text'}</p>
  }

  if (node.type === 'button') {
    return (
      <ButtonView label={props.label ?? 'Button'} href={props.href} surface={surface} edit={edit} />
    )
  }

  if (node.type === 'image') {
    const src = safeImageSrc(props.src) ?? '/placeholder.svg'
    // External images bypass the optimizer: arbitrary user hosts cannot be
    // allow-listed ahead of time and fetching them server-side would be SSRF.
    const external = /^https?:\/\//i.test(src)
    return (
      <Image
        className={clsx('w-full border border-line/10', published ? 'rounded-2xl' : 'rounded-xl')}
        src={src}
        alt={props.alt ?? 'Image'}
        width={published ? 1200 : 600}
        height={published ? 675 : 320}
        sizes={published ? '(min-width: 768px) 768px, 100vw' : '600px'}
        unoptimized={external}
      />
    )
  }

  if (node.type === 'list') {
    const items = (props.items ?? []).filter((item) => item.trim().length > 0)
    if (items.length === 0) {
      return <p className="text-sm text-slate-500">Empty list</p>
    }
    return (
      <ul
        className={clsx(
          'list-disc space-y-1.5 pl-6 text-slate-300',
          published ? 'text-lg leading-relaxed' : 'text-sm'
        )}
      >
        {items.map((item, index) => (
          <li key={index}>{item}</li>
        ))}
      </ul>
    )
  }

  if (node.type === 'divider') {
    return <hr className="border-line/10" />
  }

  if (node.type === 'spacer') {
    return <div aria-hidden className={SPACER_HEIGHT[props.size ?? 'md'] ?? SPACER_HEIGHT.md} />
  }

  if (node.type === 'quote') {
    return (
      <blockquote
        className={clsx(
          'border-l-2 border-indigo-400/40 pl-5 text-slate-200',
          published ? 'text-xl italic leading-relaxed' : 'text-base italic'
        )}
      >
        {editing && edit ? (
          <EditableText
            value={props.content ?? ''}
            multiline
            onCommit={(next) => commit(edit, { content: next })}
            onCancel={edit.onEnd}
          />
        ) : (
          <p>{props.content ?? 'Quote'}</p>
        )}
        {props.author ? (
          <footer className="mt-2 text-sm not-italic text-slate-400">— {props.author}</footer>
        ) : null}
      </blockquote>
    )
  }

  if (node.type === 'video') {
    const embed = toEmbedUrl(props.src ?? '')
    if (!published || !embed) {
      // The editor never loads third-party frames; it shows a lightweight card.
      return (
        <div className="flex aspect-video items-center justify-center rounded-xl border border-dashed border-line/15 bg-surface/[0.03] text-xs text-slate-500">
          {embed ? 'Video' : 'Add a YouTube or Vimeo URL'}
        </div>
      )
    }
    return (
      <figure className="space-y-2">
        <div className="aspect-video overflow-hidden rounded-2xl border border-line/10">
          <iframe
            className="h-full w-full"
            src={embed}
            title={props.alt || 'Embedded video'}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        </div>
        {props.alt ? <figcaption className="text-sm text-slate-400">{props.alt}</figcaption> : null}
      </figure>
    )
  }

  if (node.type === 'hero') {
    const titleClasses = clsx(
      'font-semibold tracking-tight text-strong',
      published ? 'text-4xl sm:text-5xl' : 'text-2xl'
    )
    return (
      <section className={clsx('space-y-4', published && 'py-6')}>
        {editing && edit ? (
          <EditableText
            value={props.content ?? ''}
            className={titleClasses}
            onCommit={(next) => commit(edit, { content: next })}
            onCancel={edit.onEnd}
          />
        ) : (
          <h1 className={titleClasses}>{props.content ?? 'Hero title'}</h1>
        )}
        {props.subtitle ? (
          <p className={published ? 'text-xl text-slate-400' : 'text-sm text-slate-400'}>
            {props.subtitle}
          </p>
        ) : null}
        {(props.label || props.href) && (
          <ButtonView label={props.label ?? 'Get started'} href={props.href} surface={surface} />
        )}
      </section>
    )
  }

  return null
}
