import Image from 'next/image'
import Link from 'next/link'
import clsx from 'clsx'
import { EditableText } from './EditableText'
import { PublicInquiryForm } from './PublicInquiryForm'
import { PropertyListingGrid } from './PropertyListingGrid'
import { BowlBuilder } from './BowlBuilder'
import { safeHref, safeImageSrc } from '@/lib/safe-url'
import type { BlockTone, BuilderEntry, BuilderNode, BuilderNodeProps } from './types'

/**
 * Where a block is being drawn. The editor canvas needs compact, subdued
 * styling that sits inside a card; a published page wants full marketing
 * typography. Both share the same markup and copy so they never drift.
 */
export type BlockSurface = 'editor' | 'published' | 'template-preview'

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

function isCentered(align: BuilderNodeProps['align']): boolean {
  return align === 'center'
}

function alignText(align: BuilderNodeProps['align']): string {
  return isCentered(align) ? 'text-center' : 'text-left'
}

function cleanEntries(
  entries: BuilderEntry[] | undefined
): { title: string; meta: string; body: string; image: string; points: string[] }[] {
  return (entries ?? [])
    .map((entry) => ({
      title: (entry.title ?? '').trim(),
      meta: (entry.meta ?? '').trim(),
      body: (entry.body ?? '').trim(),
      image: (entry.image ?? '').trim(),
      points: (entry.points ?? []).map((point) => point.trim()).filter(Boolean)
    }))
    .filter((entry) => entry.title.length > 0 || entry.body.length > 0 || entry.meta.length > 0)
}

/** Background treatment for section-style blocks. */
function tonePanel(tone: BlockTone | undefined, published: boolean): string {
  if (!tone || tone === 'default') return ''
  const pad = published ? 'p-8 sm:p-10' : 'p-4'
  if (tone === 'muted') return clsx('rounded-3xl border border-line/10 bg-surface/[0.035]', pad)
  if (tone === 'gradient') {
    return clsx(
      'rounded-3xl border border-line/10 bg-gradient-to-br from-indigo-500/15 via-violet-500/10 to-fuchsia-500/15',
      pad
    )
  }
  return clsx('rounded-3xl border border-line/10 bg-ink-900/80', pad)
}

function parseLinks(items: string[] | undefined): { label: string; href: string | null }[] {
  return (items ?? [])
    .map((raw) => {
      const [labelPart, hrefPart] = raw.split('|')
      const label = (labelPart ?? '').trim()
      const href = safeHref((hrefPart ?? '').trim())
      return { label, href }
    })
    .filter((link) => link.label.length > 0)
}

/** Scope internal site paths ("/about") under the published site's slug. */
function resolveSiteHref(href: string, siteSlug?: string): string {
  if (!siteSlug) return href
  if (href.startsWith('#') || href.startsWith('//')) return href
  if (href.startsWith('/')) return href === '/' ? `/${siteSlug}` : `/${siteSlug}${href}`
  return href
}

function NavLink({
  href,
  label,
  surface,
  className,
  siteSlug
}: {
  href: string | null
  label: string
  surface: BlockSurface
  className?: string
  siteSlug?: string
}) {
  if (surface !== 'published' || !href) {
    return <span className={className}>{label}</span>
  }
  const resolved = resolveSiteHref(href, siteSlug)
  if (/^(https?:|mailto:|tel:)/i.test(resolved)) {
    const external = /^https?:/i.test(resolved)
    return (
      <a
        href={resolved}
        className={className}
        {...(external ? { target: '_blank', rel: 'noopener noreferrer' } : {})}
      >
        {label}
      </a>
    )
  }
  return (
    <Link href={resolved} className={className}>
      {label}
    </Link>
  )
}

function Eyebrow({ text, center }: { text?: string; center?: boolean }) {
  if (!text) return null
  return (
    <p
      className={clsx('text-sm font-medium tracking-wide', center && 'text-center')}
      style={{ color: 'var(--site-accent)' }}
    >
      {text}
    </p>
  )
}

function ButtonView({
  label,
  href,
  surface,
  edit,
  siteSlug
}: {
  label: string
  href?: string
  surface: BlockSurface
  edit?: BlockEdit
  siteSlug?: string
}) {
  const visibleLabel = label.trim() || 'Get in touch'
  const classes = clsx(
    'inline-flex items-center justify-center rounded-lg bg-[var(--site-accent)] font-semibold text-white transition hover:brightness-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--site-accent)] focus-visible:ring-offset-2',
    surface !== 'editor' ? 'px-6 py-3 text-base' : 'px-4 py-2 text-sm'
  )
  const content =
    edit?.active === true ? (
      <EditableText
        value={visibleLabel}
        onCommit={(next) => commit(edit, { label: next })}
        onCancel={edit.onEnd}
      />
    ) : (
      visibleLabel
    )
  // The editor is a preview surface: it never navigates. A published button
  // without a destination (or with an unsafe scheme) is still just a label.
  const rawTarget = safeHref(href)
  const target = rawTarget ? resolveSiteHref(rawTarget, siteSlug) : null
  if (surface !== 'published' || !target) {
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

function CheckIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="mt-0.5 h-4 w-4 shrink-0 text-indigo-300"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="m5 12.5 4 4 10-10"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function BlockView({
  node,
  surface = 'published',
  edit,
  siteSlug
}: {
  node: BuilderNode
  surface?: BlockSurface
  edit?: BlockEdit
  siteSlug?: string
}) {
  const props = node.props ?? {}
  const published = surface !== 'editor'
  const editing = surface === 'editor' && edit?.active === true

  if (node.type === 'navbar') {
    const links = parseLinks(props.items)
    return (
      <nav
        aria-label="Site navigation"
        className={clsx(
          'flex flex-wrap items-center justify-between gap-3',
          published
            ? 'border-b border-line/10 py-4'
            : 'rounded-xl border border-line/10 bg-ink-950/70 px-3 py-2'
        )}
      >
        <span
          className={clsx(
            'font-semibold tracking-tight text-strong',
            published ? 'text-lg' : 'text-sm'
          )}
        >
          {props.content ?? 'Brand'}
        </span>
        <div className="flex flex-wrap items-center gap-4">
          {links.length > 0 && (
            <div
              className={clsx(
                'flex flex-wrap items-center gap-4',
                published ? 'text-sm' : 'text-xs'
              )}
            >
              {links.map((link, index) => (
                <NavLink
                  key={index}
                  href={link.href}
                  label={link.label}
                  surface={surface}
                  siteSlug={siteSlug}
                  className="text-slate-300 transition hover:text-strong"
                />
              ))}
            </div>
          )}
          {(props.label || props.href) && (
            <ButtonView
              label={props.label ?? 'Get started'}
              href={props.href}
              surface={surface}
              siteSlug={siteSlug}
            />
          )}
        </div>
      </nav>
    )
  }

  if (node.type === 'hero') {
    const centered = isCentered(props.align)
    const heroSrc = safeImageSrc(props.src)
    const externalHero = !!heroSrc && /^https?:\/\//i.test(heroSrc)
    const heroLayout = props.heroLayout ?? 'split'
    if (heroLayout === 'food' && heroSrc) {
      return (
        <section className="relative isolate grid min-h-[590px] overflow-hidden bg-[#39bd73] text-[#20201d] lg:min-h-[680px] lg:grid-cols-[0.93fr_1.07fr]">
          <div className="relative z-10 flex flex-col items-start justify-center px-6 py-14 sm:px-10 lg:px-14 xl:px-16">
            <Eyebrow text={props.eyebrow} />
            <h1 className="mt-7 max-w-[9ch] font-black text-[clamp(3.5rem,7.3vw,7.7rem)] uppercase leading-[0.82] tracking-[-0.065em] text-[#20201d]">
              {props.content ?? 'Good food. Better mood.'}
            </h1>
            {props.subtitle ? (
              <p className="mt-7 max-w-md text-base leading-7 text-[#183d2b] sm:text-lg">
                {props.subtitle}
              </p>
            ) : null}
            {props.label && props.href ? (
              <div className="mt-8">
                <ButtonView
                  label={props.label}
                  href={props.href}
                  surface={surface}
                  siteSlug={siteSlug}
                />
              </div>
            ) : null}
            <div className="mt-12 flex w-full items-center justify-between border-t border-[#1c5737]/30 pt-4 text-[11px] font-semibold tracking-[0.12em] text-[#143e2a]">
              <span>Freshly made. Never boring.</span>
              <span>4 LA locations</span>
            </div>
          </div>
          <div className="relative min-h-[340px] overflow-hidden lg:min-h-full">
            <Image
              src={heroSrc}
              alt={props.alt || 'A freshly made bowl'}
              fill
              sizes="(min-width: 1024px) 54vw, 100vw"
              className="object-cover"
              unoptimized={externalHero}
              priority
            />
            <div className="absolute right-5 top-5 grid size-32 rotate-6 place-content-center rounded-full bg-[#f4eb61] px-4 text-center text-sm font-black uppercase leading-tight text-[#20201d] shadow-lg sm:right-8 sm:top-8 sm:size-40">
              <span aria-hidden="true" className="mb-1 text-2xl leading-none">
                ✳
              </span>
              Real food.
              <br />
              Good energy.
            </div>
          </div>
        </section>
      )
    }
    const overlay = Boolean(heroSrc && heroLayout === 'overlay')
    const imageLeft = props.mediaSide === 'left'
    const titleClasses = clsx(
      'font-semibold tracking-tight',
      overlay ? 'text-white' : 'text-strong',
      heroLayout === 'editorial' && 'font-normal',
      published
        ? heroSrc
          ? 'text-4xl sm:text-5xl lg:text-6xl'
          : 'text-4xl sm:text-5xl'
        : 'text-2xl',
      alignText(props.align)
    )
    return (
      <section
        className={clsx(
          overlay
            ? 'relative isolate flex min-h-[460px] items-end overflow-hidden rounded-[1.75rem] border border-line/10 p-6 sm:min-h-[560px] sm:p-10 lg:p-14'
            : heroSrc
              ? clsx(
                  'grid items-center gap-7 sm:grid-cols-[1.02fr_0.98fr] sm:gap-10',
                  published
                    ? 'py-5 sm:py-8 lg:py-10'
                    : 'overflow-hidden rounded-2xl border border-line/10 bg-surface/[0.025] p-3',
                  heroLayout === 'editorial' && 'sm:grid-cols-[0.92fr_1.08fr]'
                )
              : 'space-y-4',
          published && !props.tone && !heroSrc && 'py-6',
          tonePanel(props.tone, published),
          centered && !heroSrc && 'text-center'
        )}
      >
        <div
          className={clsx(
            'space-y-5',
            heroSrc && !overlay && 'py-3 sm:py-5',
            overlay && 'relative z-10 max-w-3xl py-8 sm:py-10',
            heroSrc && !overlay && (imageLeft ? 'sm:order-2' : 'sm:order-1'),
            centered && heroSrc && 'text-left'
          )}
        >
          <Eyebrow text={props.eyebrow} center={centered && !heroSrc} />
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
            <p
              className={clsx(
                overlay ? 'text-white/80' : 'text-slate-400',
                published ? 'text-lg leading-relaxed sm:text-xl' : 'text-sm',
                centered && !heroSrc && 'mx-auto max-w-2xl'
              )}
            >
              {props.subtitle}
            </p>
          ) : null}
          {(props.label || props.href) && (
            <div className={clsx('pt-1', centered && !heroSrc && 'flex justify-center')}>
              <ButtonView
                label={props.label ?? 'Get started'}
                href={props.href}
                surface={surface}
                siteSlug={siteSlug}
              />
            </div>
          )}
        </div>
        {heroSrc ? (
          <div
            className={clsx(
              overlay
                ? 'absolute inset-0 -z-10 overflow-hidden'
                : clsx(
                    'relative isolate overflow-hidden rounded-xl bg-surface/5',
                    published
                      ? heroLayout === 'editorial'
                        ? 'h-[360px] sm:h-[440px] lg:h-[520px]'
                        : 'h-[300px] sm:h-[360px] lg:h-[420px]'
                      : 'h-[170px] sm:h-[220px]'
                  ),
              heroSrc && !overlay && (imageLeft ? 'sm:order-1' : 'sm:order-2')
            )}
          >
            <Image
              src={heroSrc}
              alt={props.alt || 'Featured image'}
              fill
              sizes="(min-width: 1024px) 46vw, (min-width: 640px) 48vw, 100vw"
              className="object-cover"
              unoptimized={externalHero}
            />
            <div
              aria-hidden="true"
              className={clsx(
                'absolute inset-0',
                overlay
                  ? 'bg-gradient-to-r from-black/75 via-black/45 to-black/5'
                  : 'bg-gradient-to-t from-black/25 via-transparent to-white/5'
              )}
            />
          </div>
        ) : null}
      </section>
    )
  }

  if (node.type === 'heading') {
    const level = props.level ?? 'h2'
    const classes = clsx(
      (published
        ? {
            h1: 'text-4xl font-semibold tracking-tight text-strong sm:text-5xl',
            h2: 'text-3xl font-semibold tracking-tight text-strong',
            h3: 'text-2xl font-semibold tracking-tight text-strong'
          }
        : {
            h1: 'text-2xl font-semibold tracking-tight text-slate-100',
            h2: 'text-xl font-semibold tracking-tight text-slate-100',
            h3: 'text-lg font-semibold tracking-tight text-slate-100'
          })[level],
      alignText(props.align)
    )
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
    const centered = isCentered(props.align)
    const classes = clsx(
      published
        ? 'text-lg leading-relaxed text-slate-300'
        : 'text-sm leading-relaxed text-slate-300',
      alignText(props.align),
      centered ? 'mx-auto max-w-2xl' : published && 'max-w-3xl'
    )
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
      <ButtonView
        label={props.label ?? 'Button'}
        href={props.href}
        surface={surface}
        edit={edit}
        siteSlug={siteSlug}
      />
    )
  }

  if (node.type === 'image') {
    const src = safeImageSrc(props.src) ?? '/placeholder.svg'
    // External images bypass the optimizer: arbitrary user hosts cannot be
    // allow-listed ahead of time and fetching them server-side would be SSRF.
    const external = /^https?:\/\//i.test(src)
    return (
      <Image
        className={clsx('w-full border border-line/10', published ? 'rounded-3xl' : 'rounded-xl')}
        src={src}
        alt={props.alt ?? 'Image'}
        width={published ? 1400 : 600}
        height={published ? 788 : 320}
        sizes={published ? '(min-width: 1024px) 896px, 100vw' : '600px'}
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
          'space-y-2.5 text-slate-300',
          published ? 'text-lg leading-relaxed' : 'text-sm'
        )}
      >
        {items.map((item, index) => (
          <li key={index} className="flex items-start gap-3">
            <CheckIcon />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    )
  }

  if (node.type === 'quote') {
    return (
      <div className={tonePanel(props.tone, published)}>
        <blockquote
          className={clsx(
            'border-l-2 border-indigo-400/50 pl-5 text-slate-200',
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
      </div>
    )
  }

  if (node.type === 'features') {
    const entries = cleanEntries(props.entries)
    if (props.variant === 'bowl-builder') {
      return (
        <section className={tonePanel(props.tone, published)}>
          <BowlBuilder siteSlug={siteSlug} />
        </section>
      )
    }
    if (props.variant === 'property-listings') {
      return (
        <section className={clsx('space-y-7', tonePanel(props.tone, published))}>
          <div className="flex flex-wrap items-end justify-between gap-5">
            <div className="max-w-2xl space-y-3">
              <Eyebrow text={props.eyebrow} />
              {props.content ? (
                <h2
                  className={clsx(
                    'font-display leading-[1.05] text-strong',
                    published ? 'text-4xl sm:text-5xl' : 'text-2xl'
                  )}
                >
                  {props.content}
                </h2>
              ) : null}
              {props.subtitle ? (
                <p
                  className={clsx(
                    'max-w-xl leading-relaxed text-slate-400',
                    published ? 'text-base sm:text-lg' : 'text-sm'
                  )}
                >
                  {props.subtitle}
                </p>
              ) : null}
            </div>
            {!editing && (
              <a
                href={siteSlug ? `/${siteSlug}/contact` : '/contact'}
                className="min-h-11 self-end border-b border-line/20 pb-2 text-sm font-medium text-strong hover:border-current"
              >
                Tell us what home looks like <span aria-hidden="true">↗</span>
              </a>
            )}
          </div>
          <PropertyListingGrid
            entries={entries}
            siteSlug={siteSlug}
            editing={surface === 'editor'}
          />
        </section>
      )
    }
    return (
      <section className={clsx('space-y-7', tonePanel(props.tone, published))}>
        <Eyebrow text={props.eyebrow} />
        {props.content ? (
          <h2
            className={clsx(
              'font-semibold tracking-tight text-strong',
              published ? 'text-3xl' : 'text-xl'
            )}
          >
            {props.content}
          </h2>
        ) : null}
        {props.subtitle ? (
          <p className={clsx('text-slate-400', published ? 'text-lg' : 'text-sm')}>
            {props.subtitle}
          </p>
        ) : null}
        {entries.length === 0 ? (
          <p className="text-sm text-slate-500">Add features in the inspector.</p>
        ) : (
          <div
            className={clsx(
              'grid gap-x-8 gap-y-7',
              entries.length >= 3 ? 'sm:grid-cols-2 lg:grid-cols-3' : 'sm:grid-cols-2'
            )}
          >
            {entries.map((entry, index) => (
              <article
                key={index}
                className={clsx(
                  entry.image ? 'group min-w-0' : 'border-t border-line/15',
                  entry.image ? '' : published ? 'pt-5' : 'pt-3'
                )}
              >
                {entry.image && (
                  <div
                    className={clsx(
                      'relative isolate overflow-hidden bg-surface/10',
                      published ? 'aspect-[1.18] sm:aspect-[1.12]' : 'aspect-[1.5]'
                    )}
                  >
                    <Image
                      src={entry.image}
                      alt={
                        entry.title ? `${entry.title} — ${props.content ?? 'Featured'}` : 'Featured'
                      }
                      fill
                      sizes="(min-width: 1024px) 31vw, (min-width: 640px) 48vw, 100vw"
                      unoptimized={/^https?:\/\//i.test(entry.image)}
                      className="object-cover transition-transform duration-500 group-hover:scale-[1.025]"
                    />
                  </div>
                )}
                {entry.meta ? (
                  <p
                    className={clsx(
                      'text-slate-400',
                      published
                        ? 'mt-4 text-[0.68rem] font-medium tracking-[0.08em] uppercase'
                        : 'mt-2 text-[0.6rem]'
                    )}
                  >
                    {entry.meta}
                  </p>
                ) : null}
                {entry.title ? (
                  <h3
                    className={clsx(
                      'font-medium tracking-tight text-strong',
                      published
                        ? entry.image
                          ? 'mt-2 text-xl sm:text-2xl'
                          : 'mt-4 text-xl'
                        : 'mt-2 text-sm'
                    )}
                  >
                    {entry.title}
                  </h3>
                ) : null}
                {entry.body ? (
                  <p
                    className={clsx(
                      'mt-1.5 text-slate-400',
                      published ? 'mt-2 max-w-sm text-sm leading-7 sm:text-base' : 'mt-1.5 text-xs'
                    )}
                  >
                    {entry.body}
                  </p>
                ) : null}
              </article>
            ))}
          </div>
        )}
      </section>
    )
  }

  if (node.type === 'stats') {
    const entries = cleanEntries(props.entries)
    return (
      <section className={clsx('space-y-5', tonePanel(props.tone, published))}>
        {props.content ? (
          <h2
            className={clsx(
              'font-semibold tracking-tight text-strong',
              published ? 'text-3xl' : 'text-xl'
            )}
          >
            {props.content}
          </h2>
        ) : null}
        {entries.length === 0 ? (
          <p className="text-sm text-slate-500">Add stats in the inspector.</p>
        ) : (
          <dl
            className={clsx(
              'grid border-y border-line/15',
              entries.length > 2 ? 'grid-cols-2 sm:grid-cols-3' : 'grid-cols-2'
            )}
          >
            {entries.map((entry, index) => (
              <div
                key={index}
                className={clsx(
                  'min-w-0',
                  published ? 'px-5 py-7 first:pl-0 sm:px-8 sm:py-9' : 'p-3'
                )}
              >
                <dt
                  className={clsx(
                    'font-semibold tracking-tight text-strong',
                    published ? 'text-4xl sm:text-5xl' : 'text-xl'
                  )}
                  style={published ? { color: 'var(--site-accent)' } : undefined}
                >
                  {entry.title}
                </dt>
                <dd className="mt-2 max-w-[18ch] text-xs font-medium leading-5 text-slate-400 sm:text-sm">
                  {entry.body}
                </dd>
              </div>
            ))}
          </dl>
        )}
      </section>
    )
  }

  if (node.type === 'testimonials' || node.type === 'team' || node.type === 'steps') {
    const entries = cleanEntries(props.entries)
    const isSteps = node.type === 'steps'
    const isTeam = node.type === 'team'
    return (
      <section className={clsx('space-y-7', tonePanel(props.tone, published))}>
        <header className="max-w-2xl space-y-2.5">
          <Eyebrow text={props.eyebrow} />
          <h2
            className={clsx(
              'font-semibold tracking-tight text-strong',
              published ? 'text-3xl sm:text-4xl' : 'text-xl'
            )}
          >
            {props.content ??
              (isSteps
                ? 'A clear path forward'
                : isTeam
                  ? 'Meet the team'
                  : 'What our clients say')}
          </h2>
          {props.subtitle ? (
            <p
              className={clsx(
                'leading-relaxed text-slate-400',
                published ? 'text-base sm:text-lg' : 'text-xs'
              )}
            >
              {props.subtitle}
            </p>
          ) : null}
        </header>
        {entries.length === 0 ? (
          <p className="text-sm text-slate-500">Add entries in the inspector.</p>
        ) : (
          <div
            className={clsx(
              'grid gap-x-8 gap-y-8',
              !isSteps && !isTeam && entries.length === 1
                ? 'max-w-4xl'
                : entries.length > 2
                  ? 'md:grid-cols-3'
                  : 'md:grid-cols-2'
            )}
          >
            {entries.map((entry, index) => (
              <article
                key={index}
                className={clsx(
                  isSteps
                    ? 'border-t border-line/20 pt-5'
                    : isTeam
                      ? 'border-t border-line/15 pt-5'
                      : published
                        ? 'border-t border-line/20 pt-5'
                        : 'relative overflow-hidden rounded-2xl border border-line/10 bg-surface/[0.025] p-3'
                )}
              >
                {isSteps ? (
                  <span className="text-xs font-medium text-slate-500">
                    Step {String(index + 1).padStart(2, '0')}
                  </span>
                ) : isTeam ? (
                  entry.image ? (
                    <div className="relative mb-5 aspect-[4/3] overflow-hidden bg-surface/5">
                      <Image
                        src={safeImageSrc(entry.image) ?? '/placeholder.svg'}
                        alt={entry.title ? `Portrait of ${entry.title}` : 'Team portrait'}
                        fill
                        sizes="(min-width: 768px) 30vw, 90vw"
                        className="object-cover"
                        unoptimized={/^https?:\/\//i.test(entry.image)}
                      />
                    </div>
                  ) : (
                    <div className="mb-5 grid h-11 w-11 place-items-center rounded-full border border-line/15 bg-surface/5 text-xs font-semibold text-slate-500">
                      {(entry.title || 'Team')
                        .split(/\s+/)
                        .slice(0, 2)
                        .map((part) => part[0])
                        .join('')
                        .toUpperCase()}
                    </div>
                  )
                ) : (
                  <span
                    aria-hidden="true"
                    className="font-serif text-5xl leading-none text-[var(--site-accent)]"
                  >
                    “
                  </span>
                )}
                {entry.body ? (
                  <p
                    className={clsx(
                      'leading-relaxed text-slate-300',
                      published
                        ? !isSteps && !isTeam && entries.length === 1
                          ? 'text-lg leading-relaxed sm:text-2xl'
                          : 'text-base'
                        : 'text-xs'
                    )}
                  >
                    {entry.body}
                  </p>
                ) : null}
                {entry.title ? (
                  <h3
                    className={clsx(
                      'font-medium text-strong',
                      entry.body && 'mt-5',
                      published ? 'text-sm' : 'text-xs'
                    )}
                  >
                    {isSteps ? entry.title.replace(/^\d+\s*[·.-]\s*/, '') : entry.title}
                  </h3>
                ) : null}
                {entry.meta ? <p className="mt-1 text-xs text-slate-500">{entry.meta}</p> : null}
              </article>
            ))}
          </div>
        )}
      </section>
    )
  }

  if (node.type === 'announcement') {
    return (
      <section
        className={clsx(
          'flex flex-col gap-3 rounded-2xl border border-line/10 bg-gradient-to-r from-indigo-500/15 via-violet-500/10 to-cyan-400/10 sm:flex-row sm:items-center sm:justify-between',
          published ? 'px-5 py-4 sm:px-6' : 'px-3 py-2.5'
        )}
      >
        <div className="flex items-start gap-3">
          {props.eyebrow ? (
            <span className="mt-0.5 shrink-0 rounded-full border border-indigo-300/20 bg-indigo-300/10 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-indigo-200">
              {props.eyebrow}
            </span>
          ) : null}
          <p
            className={clsx(
              'font-medium leading-relaxed text-strong',
              published ? 'text-sm sm:text-base' : 'text-xs'
            )}
          >
            {props.content ?? 'Share an important update with your visitors.'}
          </p>
        </div>
        {props.label ? (
          <ButtonView label={props.label} href={props.href} surface={surface} siteSlug={siteSlug} />
        ) : null}
      </section>
    )
  }

  if (node.type === 'contact') {
    const entries = cleanEntries(props.entries)
    return (
      <section className={clsx('space-y-7', tonePanel(props.tone, published))}>
        <header className="max-w-2xl space-y-2.5">
          <Eyebrow text={props.eyebrow ?? (surface === 'editor' ? 'Contact' : undefined)} />
          <h2
            className={clsx(
              'font-semibold tracking-tight text-strong',
              published ? 'text-3xl sm:text-4xl' : 'text-xl'
            )}
          >
            {props.content ?? 'Get in touch'}
          </h2>
          {props.subtitle ? (
            <p
              className={clsx(
                'leading-relaxed text-slate-400',
                published ? 'text-base sm:text-lg' : 'text-xs'
              )}
            >
              {props.subtitle}
            </p>
          ) : null}
        </header>
        {entries.length === 0 ? (
          surface === 'editor' ? (
            <p className="text-sm text-slate-500">Add contact methods in the inspector.</p>
          ) : null
        ) : (
          <div
            className={clsx(
              'grid gap-x-8 gap-y-6 border-t border-line/15 pt-5',
              entries.length > 2 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
            )}
          >
            {entries.map((entry, index) => {
              const value = entry.meta
              const href = value?.includes('@')
                ? safeHref(`mailto:${value}`)
                : value && /^[+\d() .-]{7,}$/.test(value)
                  ? safeHref(`tel:${value.replace(/[^+\d]/g, '')}`)
                  : null
              return (
                <article key={index} className="min-w-0">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-slate-500">
                    {entry.title || 'Contact'}
                  </p>
                  {value ? (
                    href && surface === 'published' ? (
                      <a
                        className="mt-2 block break-words text-base font-medium text-strong underline decoration-line/30 underline-offset-4 hover:decoration-indigo-400"
                        href={href}
                      >
                        {value}
                      </a>
                    ) : (
                      <p className="mt-2 break-words text-base font-medium text-strong">{value}</p>
                    )
                  ) : null}
                  {entry.body ? (
                    <p className="mt-1.5 max-w-xs text-sm leading-relaxed text-slate-400">
                      {entry.body}
                    </p>
                  ) : null}
                </article>
              )
            })}
          </div>
        )}
        <PublicInquiryForm
          siteSlug={siteSlug ?? ''}
          preview={!siteSlug || surface !== 'published'}
          formTitle={props.formTitle}
          nameLabel={props.nameLabel}
          emailLabel={props.emailLabel}
          subjectLabel={props.subjectLabel}
          messageLabel={props.messageLabel}
          submitLabel={props.submitLabel}
        />
      </section>
    )
  }

  if (node.type === 'split') {
    const src = safeImageSrc(props.src) ?? '/placeholder.svg'
    const external = /^https?:\/\//i.test(src)
    const imageRight = props.mediaSide === 'right'
    const bullets = (props.items ?? []).filter((item) => item.trim().length > 0)
    return (
      <section className={tonePanel(props.tone, published)}>
        <div className="grid gap-6 md:grid-cols-2 md:items-center md:gap-10">
          <div className={clsx('relative', imageRight ? 'md:order-2' : 'md:order-1')}>
            <Image
              className="w-full rounded-2xl border border-line/10"
              src={src}
              alt={props.alt ?? 'Feature preview'}
              width={published ? 900 : 600}
              height={published ? 620 : 420}
              sizes="(min-width: 768px) 45vw, 100vw"
              unoptimized={external}
            />
          </div>
          <div className={clsx('space-y-4', imageRight ? 'md:order-1' : 'md:order-2')}>
            <Eyebrow text={props.eyebrow} />
            <h2
              className={clsx(
                'font-semibold tracking-tight text-strong',
                published ? 'text-3xl' : 'text-xl'
              )}
            >
              {props.content ?? 'A clearer way to show your value'}
            </h2>
            {props.subtitle ? (
              <p
                className={clsx(
                  'leading-relaxed text-slate-400',
                  published ? 'text-lg' : 'text-sm'
                )}
              >
                {props.subtitle}
              </p>
            ) : null}
            {bullets.length > 0 && (
              <ul
                className={clsx('space-y-2.5 text-slate-300', published ? 'text-base' : 'text-sm')}
              >
                {bullets.map((item, index) => (
                  <li key={index} className="flex items-start gap-3">
                    <CheckIcon />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            )}
            {(props.label || props.href) && (
              <div className="pt-1">
                <ButtonView
                  label={props.label ?? 'Learn more'}
                  href={props.href}
                  surface={surface}
                  siteSlug={siteSlug}
                />
              </div>
            )}
          </div>
        </div>
      </section>
    )
  }

  if (node.type === 'logos') {
    const entries = cleanEntries(props.entries)
    return (
      <section
        className={clsx(
          'space-y-4 border-y border-line/15 py-5',
          !published && tonePanel(props.tone, published)
        )}
      >
        {props.content ? (
          <p className="text-xs font-medium text-slate-500">{props.content}</p>
        ) : null}
        {entries.length === 0 ? (
          <p className="text-sm text-slate-500">Add company names in the inspector.</p>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 sm:gap-x-12">
            {entries.map((entry, index) => (
              <span
                key={index}
                className={clsx(
                  'font-semibold text-slate-500',
                  published ? 'text-lg sm:text-xl' : 'text-base',
                  index === 0 && 'font-serif tracking-tight',
                  index === 1 && 'text-sm font-bold uppercase tracking-[0.12em] sm:text-base',
                  index === 2 && 'font-medium italic tracking-tight'
                )}
              >
                {entry.title}
              </span>
            ))}
          </div>
        )}
      </section>
    )
  }

  if (node.type === 'gallery') {
    const images = (props.items ?? [])
      .map((item) => safeImageSrc(item))
      .filter((item): item is string => Boolean(item))
    return (
      <section className={clsx('space-y-5', tonePanel(props.tone, published))}>
        {props.content ? (
          <h2
            className={clsx(
              'font-semibold tracking-tight text-strong',
              published ? 'text-3xl' : 'text-xl'
            )}
          >
            {props.content}
          </h2>
        ) : null}
        {props.subtitle ? (
          <p className={clsx('text-slate-400', published ? 'text-lg' : 'text-sm')}>
            {props.subtitle}
          </p>
        ) : null}
        {images.length === 0 ? (
          <p className="text-sm text-slate-500">Add image URLs in the inspector.</p>
        ) : (
          <div
            className={clsx(
              'grid gap-3 sm:gap-4',
              images.length === 1
                ? 'grid-cols-1 sm:grid-cols-1'
                : images.length === 3
                  ? 'grid-cols-2 sm:grid-cols-12'
                  : 'grid-cols-2 sm:grid-cols-3'
            )}
          >
            {images.map((src, index) => (
              <div
                key={index}
                className={clsx(
                  'relative overflow-hidden rounded-xl border border-line/10',
                  images.length === 3 && index === 0
                    ? 'col-span-2 aspect-[1.55/1] sm:col-span-7 sm:row-span-2 sm:aspect-auto sm:min-h-[420px]'
                    : images.length === 3
                      ? 'aspect-[4/3] sm:col-span-5 sm:aspect-[1.8/1]'
                      : images.length === 1
                        ? 'aspect-[16/9]'
                        : 'aspect-[4/3]'
                )}
              >
                <Image
                  className="object-cover"
                  src={src}
                  alt={
                    props.imageAlts?.[index] ||
                    `Image ${index + 1} for ${props.content || 'the gallery'}`
                  }
                  fill
                  sizes="(min-width: 640px) 30vw, 50vw"
                  unoptimized={/^https?:\/\//i.test(src)}
                />
              </div>
            ))}
          </div>
        )}
      </section>
    )
  }

  if (node.type === 'pricing') {
    const entries = cleanEntries(props.entries)
    return (
      <section className={clsx('space-y-6', tonePanel(props.tone, published))}>
        <div className="space-y-2">
          <Eyebrow text={props.eyebrow} />
          <h2
            className={clsx(
              'font-semibold tracking-tight text-strong',
              published ? 'text-3xl' : 'text-xl'
            )}
          >
            {props.content ?? 'Pricing'}
          </h2>
          {props.subtitle ? (
            <p className={clsx('text-slate-400', published ? 'text-lg' : 'text-sm')}>
              {props.subtitle}
            </p>
          ) : null}
        </div>
        {entries.length === 0 ? (
          <p className="text-sm text-slate-500">Add plans in the inspector.</p>
        ) : (
          <div
            className={clsx(
              'grid gap-4',
              entries.length >= 3 ? 'sm:grid-cols-2 lg:grid-cols-3' : 'sm:grid-cols-2'
            )}
          >
            {entries.map((entry, index) => {
              const featured = entries.length === 3 && index === 1
              return (
                <article
                  key={index}
                  className={clsx(
                    'flex flex-col rounded-2xl border p-6',
                    featured
                      ? 'border-indigo-400/40 bg-indigo-500/[0.08] shadow-glow'
                      : 'border-line/10 bg-surface/[0.03]'
                  )}
                >
                  {featured && published && (
                    <span className="mb-3 inline-flex w-fit rounded-full bg-indigo-500/20 px-2.5 py-0.5 text-[11px] font-medium text-indigo-200">
                      Most popular
                    </span>
                  )}
                  <h3 className="font-medium text-strong">{entry.title || 'Plan'}</h3>
                  {entry.meta ? (
                    <p
                      className={clsx(
                        'mt-2 font-semibold tracking-tight text-strong',
                        published ? 'text-3xl' : 'text-xl'
                      )}
                    >
                      {entry.meta}
                    </p>
                  ) : null}
                  {entry.body ? (
                    <p className="mt-1.5 text-sm text-slate-400">{entry.body}</p>
                  ) : null}
                  {entry.points.length > 0 && (
                    <ul className="mt-4 flex-1 space-y-2 text-sm text-slate-300">
                      {entry.points.map((point, i) => (
                        <li key={i} className="flex items-start gap-2.5">
                          <CheckIcon />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                  {(props.label || props.href) && (
                    <div className="mt-6">
                      <ButtonView
                        label={props.label ?? 'Choose plan'}
                        href={props.href}
                        surface={surface}
                        siteSlug={siteSlug}
                      />
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        )}
      </section>
    )
  }

  if (node.type === 'faq') {
    const entries = cleanEntries(props.entries)
    return (
      <section className={clsx('space-y-5', tonePanel(props.tone, published))}>
        {props.content ? (
          <h2
            className={clsx(
              'font-semibold tracking-tight text-strong',
              published ? 'text-3xl' : 'text-xl'
            )}
          >
            {props.content}
          </h2>
        ) : null}
        {entries.length === 0 ? (
          <p className="text-sm text-slate-500">Add questions in the inspector.</p>
        ) : (
          <div className="divide-y divide-line/10 rounded-2xl border border-line/10 bg-surface/[0.02]">
            {entries.map((entry, index) => (
              <details key={index} open={!published} className="group px-4 py-3">
                <summary className="cursor-pointer list-none text-sm font-medium text-strong marker:hidden">
                  <span className="flex items-center justify-between gap-4">
                    {entry.title || 'Question'}
                    <span
                      aria-hidden="true"
                      className="text-indigo-300 transition group-open:rotate-45"
                    >
                      +
                    </span>
                  </span>
                </summary>
                {entry.body ? (
                  <p className="mt-2 text-sm leading-relaxed text-slate-400">{entry.body}</p>
                ) : null}
              </details>
            ))}
          </div>
        )}
      </section>
    )
  }

  if (node.type === 'cta') {
    const centered = isCentered(props.align)
    const titleClasses = clsx(
      'font-semibold tracking-tight text-strong',
      published ? 'text-3xl sm:text-4xl' : 'text-xl',
      alignText(props.align)
    )
    const panel =
      props.tone === 'muted'
        ? 'rounded-2xl border border-line/10 bg-surface/[0.04]'
        : props.tone === 'dark'
          ? 'rounded-2xl border border-line/10 bg-ink-900/80'
          : props.tone === 'gradient'
            ? 'rounded-2xl border border-line/10 bg-gradient-to-br from-indigo-500/15 via-violet-500/10 to-fuchsia-500/15'
            : published
              ? ''
              : 'rounded-xl border border-line/10 bg-surface/[0.025]'
    return (
      <section
        className={clsx(
          'relative overflow-hidden',
          panel,
          published ? 'py-8 sm:py-10' : 'px-4 py-6',
          centered ? 'text-center' : 'text-left',
          published &&
            !centered &&
            'flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between'
        )}
      >
        <div className={clsx(centered && 'mx-auto max-w-2xl')}>
          <Eyebrow text={props.eyebrow} center={centered} />
          {editing && edit ? (
            <EditableText
              value={props.content ?? ''}
              className={titleClasses}
              onCommit={(next) => commit(edit, { content: next })}
              onCancel={edit.onEnd}
            />
          ) : (
            <h2 className={titleClasses}>{props.content ?? 'Ready to get started?'}</h2>
          )}
          {props.subtitle ? (
            <p
              className={clsx(
                'mt-3 text-slate-300',
                published ? 'text-lg' : 'text-sm',
                centered && 'mx-auto max-w-xl'
              )}
            >
              {props.subtitle}
            </p>
          ) : null}
        </div>
        {(props.label || props.href) && (
          <div className={clsx(centered && 'mt-6 flex justify-center', !published && 'mt-6')}>
            <ButtonView
              label={props.label ?? 'Get started'}
              href={props.href}
              surface={surface}
              siteSlug={siteSlug}
            />
          </div>
        )}
      </section>
    )
  }

  if (node.type === 'footer') {
    const links = parseLinks(props.items)
    return (
      <footer className="border-t border-line/10 pt-6">
        <div className="flex flex-wrap items-start justify-between gap-6">
          <div className="max-w-sm">
            <p className="font-semibold tracking-tight text-strong">{props.content ?? 'Brand'}</p>
            {props.subtitle ? (
              <p className="mt-1.5 text-sm text-slate-400">{props.subtitle}</p>
            ) : null}
          </div>
          {links.length > 0 && (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm">
              {links.map((link, index) => (
                <NavLink
                  key={index}
                  href={link.href}
                  label={link.label}
                  surface={surface}
                  siteSlug={siteSlug}
                  className="text-slate-400 transition hover:text-strong"
                />
              ))}
            </div>
          )}
        </div>
        {props.alt ? <p className="mt-5 text-xs text-slate-500">{props.alt}</p> : null}
      </footer>
    )
  }

  if (node.type === 'divider') {
    return <hr className="border-line/10" />
  }

  if (node.type === 'spacer') {
    return <div aria-hidden className={SPACER_HEIGHT[props.size ?? 'md'] ?? SPACER_HEIGHT.md} />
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

  return null
}
