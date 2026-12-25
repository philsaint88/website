import { z } from 'zod'
import type { CSSProperties } from 'react'
import { safeHref, safeImageSrc } from '@/lib/safe-url'
import { normalizePagePath } from '@/lib/pages'

/**
 * Every block the builder supports. `premium` blocks are gated behind a paid
 * plan (see `FREE_BLOCK_TYPES` and `src/lib/billing.ts`); everything else is
 * available to everyone.
 */
export const nodeTypeSchema = z.enum([
  'navbar',
  'hero',
  'heading',
  'text',
  'button',
  'image',
  'video',
  'list',
  'quote',
  'features',
  'stats',
  'testimonials',
  'team',
  'steps',
  'announcement',
  'contact',
  'split',
  'logos',
  'gallery',
  'pricing',
  'faq',
  'cta',
  'footer',
  'divider',
  'spacer'
])

export type NodeType = z.infer<typeof nodeTypeSchema>

/** Structured entry used by feature grids, stats, pricing, FAQ and logos. */
export const builderEntrySchema = z.object({
  title: z.string().max(200).optional(),
  meta: z.string().max(120).optional(),
  body: z.string().max(1000).optional(),
  image: z
    .string()
    .max(2048)
    .refine((value) => value === '' || safeImageSrc(value) !== null, {
      message: 'Unsupported image URL'
    })
    .optional(),
  points: z.array(z.string().max(300)).max(12).optional()
})

export type BuilderEntry = z.infer<typeof builderEntrySchema>

/** Section background treatment shared by layout blocks. */
export const blockToneSchema = z.enum(['default', 'muted', 'gradient', 'dark'])
export type BlockTone = z.infer<typeof blockToneSchema>

/**
 * A single flat bag of optional properties shared by all block types. Keeping it
 * flat (rather than a discriminated union) means adding a block is a data change
 * in `BLOCK_SPECS`, not a new branch in the renderer, inspector and validator.
 */
export const nodePropsSchema = z.object({
  content: z.string().max(5000).optional(),
  subtitle: z.string().max(1000).optional(),
  eyebrow: z.string().max(120).optional(),
  formTitle: z.string().max(160).optional(),
  nameLabel: z.string().max(100).optional(),
  emailLabel: z.string().max(100).optional(),
  subjectLabel: z.string().max(120).optional(),
  messageLabel: z.string().max(120).optional(),
  submitLabel: z.string().max(120).optional(),
  level: z.enum(['h1', 'h2', 'h3']).optional(),
  align: z.enum(['left', 'center']).optional(),
  tone: blockToneSchema.optional(),
  accentColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional(),
  mediaSide: z.enum(['left', 'right']).optional(),
  heroLayout: z.enum(['split', 'overlay', 'editorial', 'food']).optional(),
  variant: z.enum(['standard', 'property-listings', 'menu', 'bowl-builder']).optional(),
  label: z.string().max(200).optional(),
  href: z
    .string()
    .max(2048)
    .refine((value) => value === '' || safeHref(value) !== null, {
      message: 'Unsupported link URL'
    })
    .optional(),
  src: z
    .string()
    .max(2048)
    .refine((value) => value === '' || safeImageSrc(value) !== null, {
      message: 'Unsupported image or video URL'
    })
    .optional(),
  alt: z.string().max(500).optional(),
  items: z.array(z.string().max(2048)).max(50).optional(),
  imageAlts: z.array(z.string().max(500)).max(12).optional(),
  entries: z.array(builderEntrySchema).max(12).optional(),
  size: z.enum(['sm', 'md', 'lg']).optional(),
  author: z.string().max(200).optional()
})

export type BuilderNodeProps = z.infer<typeof nodePropsSchema>

export const builderNodeSchema = z.object({
  id: z.string().min(1).max(64),
  type: nodeTypeSchema,
  props: nodePropsSchema.default({})
})

export type BuilderNode = z.infer<typeof builderNodeSchema>

const DEFAULT_SITE_ACCENT = '#6258D9'

/** Resolve a site's authored accent from its shared navigation block. */
export function siteThemeStyle(nodes: readonly BuilderNode[]): CSSProperties {
  const accentColor = nodes.find((node) => node.type === 'navbar')?.props.accentColor
  const heroLayout = nodes.find((node) => node.type === 'hero')?.props.heroLayout
  return {
    '--site-accent': accentColor ?? DEFAULT_SITE_ACCENT,
    '--site-display-font':
      heroLayout === 'editorial' ? 'Gloock, Georgia, serif' : 'Sora, sans-serif'
  } as CSSProperties
}

/** Validated node tree persisted to `Page.data`. */
export const nodeTreeSchema = z.array(builderNodeSchema).max(200)

/** A reusable page inside a multi-page site template. */
export const templatePageSchema = z.object({
  path: z
    .string()
    .min(1)
    .max(200)
    .refine((path) => normalizePagePath(path) === path, {
      message: 'Page paths must be canonical paths such as /about'
    }),
  title: z.string().min(1).max(120),
  nodes: nodeTreeSchema
})

const multipageTemplateSchema = z
  .object({ pages: z.array(templatePageSchema).min(1).max(20) })
  .superRefine((template, context) => {
    const paths = template.pages.map((page) => page.path)
    if (!paths.includes('/')) {
      context.addIssue({
        code: 'custom',
        path: ['pages'],
        message: 'A template must include a home page'
      })
    }
    if (new Set(paths).size !== paths.length) {
      context.addIssue({ code: 'custom', path: ['pages'], message: 'Page paths must be unique' })
    }
  })

/** Accept existing single-page templates while storing new templates as page collections. */
export const templateDataSchema = z.union([
  nodeTreeSchema.transform((nodes) => ({ pages: [{ path: '/', title: 'Home', nodes }] })),
  multipageTemplateSchema
])

export type TemplatePage = z.infer<typeof templatePageSchema>
export type TemplateData = z.infer<typeof multipageTemplateSchema>

export function parseTemplateData(value: unknown): TemplateData | null {
  const parsed = templateDataSchema.safeParse(value)
  return parsed.success ? parsed.data : null
}

/** Immutable page tree captured on publish and stored on `SiteVersion.snapshot`. */
export const siteSnapshotSchema = z.object({
  pages: z.array(
    z.object({
      path: z.string().min(1).max(512),
      nodes: nodeTreeSchema
    })
  )
})

export type SiteSnapshot = z.infer<typeof siteSnapshotSchema>

/** How the inspector renders an editable property. */
export type BlockFieldKind = 'text' | 'textarea' | 'url' | 'select' | 'list' | 'entries' | 'image'

export type EntryFieldKey = 'title' | 'meta' | 'body' | 'points'
export type EntryFieldLabels = Partial<Record<EntryFieldKey, string>>

export type BlockField = {
  key: keyof BuilderNodeProps
  label: string
  kind: BlockFieldKind
  placeholder?: string
  options?: { value: string; label: string }[]
  /** Which inputs an `entries` field renders (defaults to title + body). */
  entryFields?: EntryFieldKey[]
  entryLabels?: EntryFieldLabels
}

export type BlockSpec = {
  type: NodeType
  label: string
  description: string
  /** 24×24 stroke icon `d` path used by the palette. */
  icon: string
  /** Requires a paid plan; hidden from the free palette. */
  premium?: boolean
  /**
   * The block's primary text field, if it can be edited directly on the canvas.
   * Blocks without one are edited only through the inspector.
   */
  inline?: { key: keyof BuilderNodeProps; multiline?: boolean }
  fields: BlockField[]
}

const HEADING_LEVELS = [
  { value: 'h1', label: 'Heading 1' },
  { value: 'h2', label: 'Heading 2' },
  { value: 'h3', label: 'Heading 3' }
]

const SPACER_SIZES = [
  { value: 'sm', label: 'Small' },
  { value: 'md', label: 'Medium' },
  { value: 'lg', label: 'Large' }
]

const ALIGN_OPTIONS = [
  { value: 'left', label: 'Left' },
  { value: 'center', label: 'Center' }
]

const TONE_OPTIONS = [
  { value: 'default', label: 'Default' },
  { value: 'muted', label: 'Soft panel' },
  { value: 'gradient', label: 'Accent gradient' },
  { value: 'dark', label: 'Deep contrast' }
]

const MEDIA_SIDE_OPTIONS = [
  { value: 'left', label: 'Image left' },
  { value: 'right', label: 'Image right' }
]

const ALIGN_FIELD: BlockField = {
  key: 'align',
  label: 'Alignment',
  kind: 'select',
  options: ALIGN_OPTIONS
}

const TONE_FIELD: BlockField = {
  key: 'tone',
  label: 'Background',
  kind: 'select',
  options: TONE_OPTIONS
}

/**
 * The single source of truth for the block library: the palette, the inspector
 * and `createNode` all derive from this list.
 */
export const BLOCK_SPECS: BlockSpec[] = [
  {
    type: 'navbar',
    label: 'Nav bar',
    description: 'Brand, links and a CTA',
    icon: 'M4 5h16v14H4zM4 9h16M8 14h8',
    fields: [
      { key: 'content', label: 'Brand name', kind: 'text', placeholder: 'Northstar' },
      {
        key: 'items',
        label: 'Links (Label | /path or https://…)',
        kind: 'list'
      },
      { key: 'label', label: 'Button label (optional)', kind: 'text' },
      { key: 'href', label: 'Button link', kind: 'url', placeholder: '/signup' }
    ]
  },
  {
    type: 'hero',
    label: 'Hero',
    description: 'Headline, proof and CTA',
    icon: 'M4 5h16v6H4zM4 14h10M4 18h7',
    inline: { key: 'content' },
    fields: [
      { key: 'eyebrow', label: 'Eyebrow (optional)', kind: 'text', placeholder: 'New · v2.0' },
      { key: 'content', label: 'Title', kind: 'textarea' },
      { key: 'subtitle', label: 'Subtitle', kind: 'textarea' },
      { key: 'label', label: 'Button label', kind: 'text' },
      { key: 'href', label: 'Button link', kind: 'url', placeholder: 'https://…' },
      { key: 'src', label: 'Hero image', kind: 'image' },
      { key: 'alt', label: 'Image description', kind: 'text', placeholder: 'Describe the image' },
      {
        key: 'heroLayout',
        label: 'Image layout',
        kind: 'select',
        options: [
          { value: 'split', label: 'Split composition' },
          { value: 'overlay', label: 'Image overlay' },
          { value: 'editorial', label: 'Editorial frame' }
        ]
      },
      { key: 'mediaSide', label: 'Image position', kind: 'select', options: MEDIA_SIDE_OPTIONS },
      ALIGN_FIELD,
      TONE_FIELD
    ]
  },
  {
    type: 'heading',
    label: 'Heading',
    description: 'Section title',
    icon: 'M6 4v16M18 4v16M6 12h12',
    inline: { key: 'content' },
    fields: [
      {
        key: 'content',
        label: 'Heading',
        kind: 'textarea',
        placeholder: 'A clear, specific headline'
      },
      { key: 'level', label: 'Size', kind: 'select', options: HEADING_LEVELS },
      ALIGN_FIELD
    ]
  },
  {
    type: 'text',
    label: 'Text',
    description: 'Paragraph of copy',
    icon: 'M4 6h16M4 12h12M4 18h8',
    inline: { key: 'content', multiline: true },
    fields: [{ key: 'content', label: 'Paragraph', kind: 'textarea' }, ALIGN_FIELD]
  },
  {
    type: 'button',
    label: 'Button',
    description: 'Call to action',
    icon: 'M4 8h16v8H4z',
    inline: { key: 'label' },
    fields: [
      { key: 'label', label: 'Label', kind: 'text' },
      { key: 'href', label: 'Link (optional)', kind: 'url', placeholder: 'https://…' }
    ]
  },
  {
    type: 'image',
    label: 'Image',
    description: 'Picture or screenshot',
    icon: 'M4 5h16v14H4zM4 15l5-4 4 3 3-2 4 3',
    fields: [
      { key: 'src', label: 'Image', kind: 'image' },
      { key: 'alt', label: 'Alt text', kind: 'text' }
    ]
  },
  {
    type: 'video',
    label: 'Video',
    description: 'YouTube or Vimeo embed',
    icon: 'M4 5h16v14H4zM10 9l6 3-6 3z',
    premium: true,
    fields: [
      { key: 'src', label: 'Video URL', kind: 'url', placeholder: 'https://youtube.com/watch?v=…' },
      { key: 'alt', label: 'Caption (optional)', kind: 'text' }
    ]
  },
  {
    type: 'list',
    label: 'List',
    description: 'Checklist of benefits',
    icon: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
    fields: [{ key: 'items', label: 'Items (one per line)', kind: 'list' }]
  },
  {
    type: 'quote',
    label: 'Quote',
    description: 'Customer testimonial',
    icon: 'M6 8h5v5H6zM13 8h5v5h-5zM6 13c0 2 1.5 3 3.5 3M13 13c0 2 1.5 3 3.5 3',
    inline: { key: 'content', multiline: true },
    fields: [
      { key: 'content', label: 'Quote', kind: 'textarea' },
      { key: 'author', label: 'Attribution', kind: 'text', placeholder: 'Ada Lovelace, CTO' },
      TONE_FIELD
    ]
  },
  {
    type: 'features',
    label: 'Feature grid',
    description: 'Cards for key benefits',
    icon: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
    premium: true,
    fields: [
      {
        key: 'variant',
        label: 'Section style',
        kind: 'select',
        options: [
          { value: 'standard', label: 'Feature cards' },
          { value: 'property-listings', label: 'Property listings' },
          { value: 'menu', label: 'Menu items' },
          { value: 'bowl-builder', label: 'Interactive bowl builder' }
        ]
      },
      { key: 'eyebrow', label: 'Eyebrow (optional)', kind: 'text', placeholder: 'Platform' },
      { key: 'content', label: 'Heading (optional)', kind: 'text' },
      { key: 'subtitle', label: 'Subheading (optional)', kind: 'textarea' },
      {
        key: 'entries',
        label: 'Features',
        kind: 'entries',
        entryFields: ['title', 'body'],
        entryLabels: { title: 'Feature title', body: 'Short description' }
      },
      TONE_FIELD
    ]
  },
  {
    type: 'stats',
    label: 'Stats',
    description: 'Row of key numbers',
    icon: 'M4 19V9m5 10V5m5 14v-7m5 7V8',
    premium: true,
    fields: [
      { key: 'content', label: 'Heading (optional)', kind: 'text' },
      {
        key: 'entries',
        label: 'Stats',
        kind: 'entries',
        entryFields: ['title', 'body'],
        entryLabels: { title: 'Value (e.g. 12k+)', body: 'Label' }
      },
      TONE_FIELD
    ]
  },
  {
    type: 'testimonials',
    label: 'Testimonials',
    description: 'Editorial customer proof',
    icon: 'M5 7h14v10H9l-4 3zM8 11h8M8 14h5',
    premium: true,
    fields: [
      { key: 'eyebrow', label: 'Eyebrow', kind: 'text', placeholder: 'Customer stories' },
      { key: 'content', label: 'Heading', kind: 'text' },
      { key: 'subtitle', label: 'Supporting text', kind: 'textarea' },
      {
        key: 'entries',
        label: 'Testimonials',
        kind: 'entries',
        entryFields: ['body', 'title', 'meta'],
        entryLabels: { body: 'Quote', title: 'Customer', meta: 'Role and company' }
      },
      TONE_FIELD
    ]
  },
  {
    type: 'team',
    label: 'Team',
    description: 'People and expertise',
    icon: 'M16 20v-1a4 4 0 0 0-8 0v1M12 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM20 20v-1a4 4 0 0 0-3-3.87',
    premium: true,
    fields: [
      { key: 'eyebrow', label: 'Eyebrow', kind: 'text', placeholder: 'Our people' },
      { key: 'content', label: 'Heading', kind: 'text' },
      { key: 'subtitle', label: 'Supporting text', kind: 'textarea' },
      {
        key: 'entries',
        label: 'People',
        kind: 'entries',
        entryFields: ['title', 'meta', 'body'],
        entryLabels: { title: 'Name', meta: 'Role', body: 'Short biography' }
      },
      TONE_FIELD
    ]
  },
  {
    type: 'steps',
    label: 'Process',
    description: 'A clear path from start to result',
    icon: 'M5 6h14M5 12h14M5 18h14M8 4v4M16 10v4M10 16v4',
    premium: true,
    fields: [
      { key: 'eyebrow', label: 'Eyebrow', kind: 'text', placeholder: 'How it works' },
      { key: 'content', label: 'Heading', kind: 'text' },
      { key: 'subtitle', label: 'Supporting text', kind: 'textarea' },
      {
        key: 'entries',
        label: 'Steps',
        kind: 'entries',
        entryFields: ['title', 'body'],
        entryLabels: { title: 'Step title', body: 'What happens' }
      },
      TONE_FIELD
    ]
  },
  {
    type: 'announcement',
    label: 'Announcement',
    description: 'A concise, high-visibility update',
    icon: 'M4 11V7l13-3v16L4 17v-4M4 11h13M7 18l1 3',
    fields: [
      { key: 'eyebrow', label: 'Label', kind: 'text', placeholder: 'Just launched' },
      { key: 'content', label: 'Message', kind: 'textarea' },
      { key: 'label', label: 'Link label (optional)', kind: 'text' },
      { key: 'href', label: 'Link', kind: 'url' },
      TONE_FIELD
    ]
  },
  {
    type: 'contact',
    label: 'Contact details',
    description: 'Ways to reach your business',
    icon: 'M4 6h16v12H4zM4 8l8 6 8-6M8 18v2m8-2v2',
    fields: [
      { key: 'eyebrow', label: 'Eyebrow', kind: 'text', placeholder: 'Get in touch' },
      { key: 'content', label: 'Heading', kind: 'text' },
      { key: 'subtitle', label: 'Supporting text', kind: 'textarea' },
      { key: 'formTitle', label: 'Form heading', kind: 'text', placeholder: 'Send an enquiry' },
      { key: 'nameLabel', label: 'Name field label', kind: 'text', placeholder: 'Your name' },
      { key: 'emailLabel', label: 'Email field label', kind: 'text', placeholder: 'Email address' },
      {
        key: 'subjectLabel',
        label: 'Subject field label',
        kind: 'text',
        placeholder: 'What is this about?'
      },
      {
        key: 'messageLabel',
        label: 'Message field label',
        kind: 'text',
        placeholder: 'Your message'
      },
      { key: 'submitLabel', label: 'Submit button', kind: 'text', placeholder: 'Send enquiry' },
      {
        key: 'entries',
        label: 'Contact methods',
        kind: 'entries',
        entryFields: ['title', 'meta', 'body'],
        entryLabels: { title: 'Method', meta: 'Email, phone or address', body: 'Details' }
      },
      TONE_FIELD
    ]
  },
  {
    type: 'split',
    label: 'Split feature',
    description: 'Image beside copy and CTA',
    icon: 'M4 5h7v14H4zM14 7h6M14 11h6M14 15h4',
    premium: true,
    fields: [
      { key: 'eyebrow', label: 'Eyebrow (optional)', kind: 'text' },
      { key: 'content', label: 'Heading', kind: 'textarea' },
      { key: 'subtitle', label: 'Paragraph', kind: 'textarea' },
      { key: 'items', label: 'Bullet points (one per line)', kind: 'list' },
      { key: 'label', label: 'Button label', kind: 'text' },
      { key: 'href', label: 'Button link', kind: 'url', placeholder: '/signup' },
      { key: 'src', label: 'Image', kind: 'image' },
      { key: 'alt', label: 'Image alt text', kind: 'text' },
      { key: 'mediaSide', label: 'Image position', kind: 'select', options: MEDIA_SIDE_OPTIONS },
      TONE_FIELD
    ]
  },
  {
    type: 'logos',
    label: 'Logo cloud',
    description: 'Social proof wordmarks',
    icon: 'M4 8h5v8H4zM10 8h4v8h-4zM16 8h4v8h-4z',
    premium: true,
    fields: [
      {
        key: 'content',
        label: 'Heading (optional)',
        kind: 'text',
        placeholder: 'Trusted by teams at'
      },
      {
        key: 'entries',
        label: 'Company names',
        kind: 'entries',
        entryFields: ['title'],
        entryLabels: { title: 'Company' }
      },
      TONE_FIELD
    ]
  },
  {
    type: 'gallery',
    label: 'Gallery',
    description: 'Responsive image grid',
    icon: 'M4 5h7v7H4zM13 5h7v7h-7zM4 14h7v5H4zM13 14h7v5h-7z',
    premium: true,
    fields: [
      { key: 'content', label: 'Heading (optional)', kind: 'text' },
      { key: 'subtitle', label: 'Subheading (optional)', kind: 'textarea' },
      { key: 'items', label: 'Image URLs (one per line)', kind: 'list' },
      TONE_FIELD
    ]
  },
  {
    type: 'pricing',
    label: 'Pricing',
    description: 'Plan cards with features',
    icon: 'M4 6h16v12H4zM8 10h8M8 14h5',
    premium: true,
    fields: [
      { key: 'eyebrow', label: 'Eyebrow (optional)', kind: 'text', placeholder: 'Pricing' },
      { key: 'content', label: 'Heading', kind: 'text' },
      { key: 'subtitle', label: 'Subheading', kind: 'textarea' },
      {
        key: 'entries',
        label: 'Plans',
        kind: 'entries',
        entryFields: ['title', 'meta', 'body', 'points'],
        entryLabels: {
          title: 'Plan name',
          meta: 'Price (e.g. $29/mo)',
          body: 'Who it is for',
          points: 'Included features (one per line)'
        }
      },
      { key: 'label', label: 'Button label', kind: 'text', placeholder: 'Choose plan' },
      { key: 'href', label: 'Button link', kind: 'url', placeholder: '/signup' },
      TONE_FIELD
    ]
  },
  {
    type: 'faq',
    label: 'FAQ',
    description: 'Expandable questions',
    icon: 'M12 17h.01M9.1 9a2.9 2.9 0 1 1 5.8 0c0 2-2.9 2-2.9 4',
    premium: true,
    fields: [
      { key: 'content', label: 'Heading (optional)', kind: 'text' },
      {
        key: 'entries',
        label: 'Questions',
        kind: 'entries',
        entryFields: ['title', 'body'],
        entryLabels: { title: 'Question', body: 'Answer' }
      },
      TONE_FIELD
    ]
  },
  {
    type: 'cta',
    label: 'CTA banner',
    description: 'Closing call to action',
    icon: 'M4 7h16v10H4zM9 12h6',
    inline: { key: 'content' },
    fields: [
      { key: 'eyebrow', label: 'Eyebrow (optional)', kind: 'text' },
      { key: 'content', label: 'Title', kind: 'textarea' },
      { key: 'subtitle', label: 'Supporting text', kind: 'textarea' },
      { key: 'label', label: 'Button label', kind: 'text' },
      { key: 'href', label: 'Button link', kind: 'url', placeholder: 'https://…' },
      ALIGN_FIELD,
      TONE_FIELD
    ]
  },
  {
    type: 'footer',
    label: 'Footer',
    description: 'Brand, links and small print',
    icon: 'M4 5h16v14H4zM4 15h16M7 18h5',
    fields: [
      { key: 'content', label: 'Brand name', kind: 'text' },
      { key: 'subtitle', label: 'Tagline', kind: 'text' },
      { key: 'items', label: 'Links (Label | /path or https://…)', kind: 'list' },
      {
        key: 'alt',
        label: 'Small print',
        kind: 'text',
        placeholder: '© 2026 Company. All rights reserved.'
      }
    ]
  },
  {
    type: 'divider',
    label: 'Divider',
    description: 'Horizontal rule',
    icon: 'M3 12h18',
    fields: []
  },
  {
    type: 'spacer',
    label: 'Spacer',
    description: 'Vertical space',
    icon: 'M12 3v18M9 6l3-3 3 3M9 18l3 3 3-3',
    fields: [{ key: 'size', label: 'Height', kind: 'select', options: SPACER_SIZES }]
  }
]

/** Block types available to everyone; the rest require a paid plan. */
export const FREE_BLOCK_TYPES: NodeType[] = BLOCK_SPECS.filter((spec) => !spec.premium).map(
  (spec) => spec.type
)

export const PALETTE_ITEMS: { type: NodeType; label: string; description: string }[] =
  BLOCK_SPECS.map(({ type, label, description }) => ({ type, label, description }))

const BLOCK_SPEC_BY_TYPE: Record<NodeType, BlockSpec> = BLOCK_SPECS.reduce(
  (map, spec) => ({ ...map, [spec.type]: spec }),
  {} as Record<NodeType, BlockSpec>
)

export function getBlockSpec(type: NodeType): BlockSpec {
  return BLOCK_SPEC_BY_TYPE[type]
}

/** Starting properties for a freshly added block — written as real copy. */
const DEFAULT_PROPS: Record<NodeType, BuilderNodeProps> = {
  navbar: {
    content: 'Your brand',
    items: ['About | /about', 'Services | /services', 'Contact | /contact'],
    label: 'Get in touch',
    href: ''
  },
  hero: {
    eyebrow: 'Your introduction',
    content: 'Show people what makes your work matter',
    subtitle: 'Describe what you do, who you serve and what makes your approach useful.',
    label: 'Start a conversation',
    href: '',
    src: '',
    alt: '',
    heroLayout: 'split',
    mediaSide: 'right',
    align: 'left',
    tone: 'default'
  },
  heading: { content: 'Built for teams who ship', level: 'h2', align: 'left' },
  text: {
    content:
      'Describe what you offer in one clear, confident sentence — then back it up with proof.',
    align: 'left'
  },
  button: { label: 'Get started', href: '' },
  image: { src: '/placeholder.svg', alt: 'Image' },
  video: { src: '', alt: '' },
  list: { items: ['Clear, specific benefit', 'Proof point or key detail', 'What happens next'] },
  quote: {
    content: 'Add an approved quote from a real customer or partner.',
    author: 'Customer name, role or organization',
    tone: 'default'
  },
  features: {
    eyebrow: 'Platform',
    content: 'Everything you need to launch and grow',
    subtitle: 'A focused toolkit built with the craft of a design studio.',
    entries: [
      {
        title: 'Ship in days, not months',
        body: 'Start from a tested layout and publish a site that feels considered.'
      },
      {
        title: 'Built to convert',
        body: 'Clear hierarchy, proof and calls to action on every page.'
      },
      {
        title: 'Grows with your business',
        body: 'Add pages, connect a domain and upgrade blocks as you scale.'
      }
    ],
    tone: 'default'
  },
  stats: {
    content: 'Add verified figures',
    entries: [
      { title: 'Metric 01', body: 'Add a verified figure' },
      { title: 'Metric 02', body: 'Add a verified figure' },
      { title: 'Metric 03', body: 'Add a verified figure' }
    ],
    tone: 'default'
  },
  testimonials: {
    eyebrow: 'Customer stories',
    content: 'Trusted by teams doing meaningful work',
    subtitle: 'A few words from the people closest to the work.',
    entries: [
      {
        title: 'Customer name',
        meta: 'Role and organization',
        body: 'Replace this with a real customer quote before publishing.'
      }
    ],
    tone: 'default'
  },
  team: {
    eyebrow: 'The team',
    content: 'Experienced people, invested in the outcome',
    subtitle: 'A small senior team with the range to take a project from first question to launch.',
    entries: [
      {
        title: 'Team member',
        meta: 'Role or specialty',
        body: 'Add a short introduction and the work this person leads.'
      },
      {
        title: 'Team member',
        meta: 'Role or specialty',
        body: 'Add a short introduction and the work this person leads.'
      },
      {
        title: 'Team member',
        meta: 'Role or specialty',
        body: 'Add a short introduction and the work this person leads.'
      }
    ],
    tone: 'default'
  },
  steps: {
    eyebrow: 'A considered process',
    content: 'From first conversation to lasting results',
    subtitle: 'A simple, transparent path keeps the important decisions moving.',
    entries: [
      {
        title: '01 · Discover',
        body: 'Align on the audience, the opportunity and what success needs to look like.'
      },
      {
        title: '02 · Shape',
        body: 'Turn the strategy into a clear story, a useful system and a focused design.'
      },
      {
        title: '03 · Deliver',
        body: 'Build, review and launch together, then use what we learn to keep improving.'
      }
    ],
    tone: 'default'
  },
  announcement: {
    eyebrow: 'New release',
    content: 'Meet the new way to publish your work.',
    label: 'Explore what is new',
    href: '',
    tone: 'gradient'
  },
  contact: {
    eyebrow: 'Get in touch',
    content: 'Tell us what you have in mind',
    subtitle: 'Add the best ways for people to reach your team.',
    formTitle: 'Send an enquiry',
    nameLabel: 'Your name',
    emailLabel: 'Email address',
    subjectLabel: 'What can we help with?',
    messageLabel: 'Your message',
    submitLabel: 'Send enquiry',
    entries: [
      { title: 'Email', meta: 'hello@yourdomain.com', body: 'Replace with your business email.' },
      { title: 'Phone', meta: '+1 555 0100', body: 'Add your opening hours or response time.' },
      { title: 'Visit', meta: 'Your address', body: 'Add directions or appointment details.' }
    ],
    tone: 'default'
  },
  split: {
    eyebrow: 'Overview',
    content: 'Turn complex work into a clear, confident story',
    subtitle:
      'Show the value of your product with a focused layout that pairs a strong visual with proof.',
    items: ['Real-time dashboards', 'Automated monthly reporting', 'Export-ready audit trail'],
    label: 'Explore the platform',
    href: '',
    src: '/placeholder.svg',
    alt: 'Product preview',
    mediaSide: 'left',
    tone: 'default'
  },
  logos: {
    content: 'Selected clients and partners',
    entries: [
      { title: 'Client name' },
      { title: 'Client name' },
      { title: 'Partner name' },
      { title: 'Client name' },
      { title: 'Partner name' }
    ],
    tone: 'default'
  },
  gallery: {
    content: 'Selected work',
    subtitle: 'A snapshot of recent projects and the outcomes they delivered.',
    items: ['/placeholder.svg', '/placeholder.svg', '/placeholder.svg'],
    tone: 'default'
  },
  pricing: {
    eyebrow: 'Pricing',
    content: 'Clear options for the work you need',
    subtitle: 'Describe what each option includes and who it is designed to help.',
    entries: [
      {
        title: 'Plan name',
        meta: 'Set price',
        body: 'Describe who this is for',
        points: ['Add an included service', 'Add an included service', 'Add an included service']
      },
      {
        title: 'Plan name',
        meta: 'Set price',
        body: 'Describe who this is for',
        points: ['Add an included service', 'Add an included service', 'Add an included service']
      },
      {
        title: 'Plan name',
        meta: 'Set price',
        body: 'Describe who this is for',
        points: ['Add an included service', 'Add an included service', 'Add an included service']
      }
    ],
    label: 'Choose plan',
    href: '',
    tone: 'default'
  },
  faq: {
    content: 'Frequently asked questions',
    entries: [
      {
        title: 'Can I change my content later?',
        body: 'Yes — edit drafts and publish again any time.'
      },
      {
        title: 'Do I need a credit card to start?',
        body: 'No. Start on the free plan and upgrade when ready.'
      }
    ],
    tone: 'default'
  },
  cta: {
    eyebrow: 'Next step',
    content: 'Ready to move the work forward?',
    subtitle: 'Tell visitors what to do next and what they can expect.',
    label: 'Get in touch',
    href: '',
    align: 'center',
    tone: 'default'
  },
  footer: {
    content: 'Your brand',
    subtitle: 'A concise description of your business or organization.',
    items: ['About | /about', 'Services | /services', 'Contact | /contact'],
    alt: '© Add year and business name.'
  },
  divider: {},
  spacer: { size: 'md' }
}

function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2)
}

function cloneProps(props: BuilderNodeProps): BuilderNodeProps {
  return {
    ...props,
    items: props.items ? [...props.items] : undefined,
    imageAlts: props.imageAlts ? [...props.imageAlts] : undefined,
    entries: props.entries
      ? props.entries.map((entry) => ({
          ...entry,
          image: entry.image,
          points: entry.points ? [...entry.points] : undefined
        }))
      : undefined
  }
}

export function createNode(type: NodeType): BuilderNode {
  return { id: newId(), type, props: cloneProps(DEFAULT_PROPS[type]) }
}

/** Copy a node with a fresh id, keeping its type and current content. */
export function cloneNode(node: BuilderNode): BuilderNode {
  return { id: newId(), type: node.type, props: cloneProps(node.props) }
}
