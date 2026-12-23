import { z } from 'zod'
import { safeHref, safeImageSrc } from '@/lib/safe-url'

/**
 * Every block the builder supports. `premium` blocks are gated behind a paid
 * plan (see `FREE_BLOCK_TYPES` and `src/lib/billing.ts`); everything else is
 * available to everyone.
 */
export const nodeTypeSchema = z.enum([
  'heading',
  'text',
  'button',
  'image',
  'list',
  'divider',
  'spacer',
  'quote',
  'video',
  'hero'
])

export type NodeType = z.infer<typeof nodeTypeSchema>

/**
 * A single flat bag of optional properties shared by all block types. Keeping it
 * flat (rather than a discriminated union) means adding a block is a data change
 * in `BLOCK_SPECS`, not a new branch in the renderer, inspector and validator.
 */
export const nodePropsSchema = z.object({
  content: z.string().max(5000).optional(),
  subtitle: z.string().max(1000).optional(),
  level: z.enum(['h1', 'h2', 'h3']).optional(),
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
  items: z.array(z.string().max(500)).max(50).optional(),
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

/** Validated node tree persisted to `Page.data`. */
export const nodeTreeSchema = z.array(builderNodeSchema).max(200)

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
export type BlockFieldKind = 'text' | 'textarea' | 'url' | 'select' | 'list' | 'image'

export type BlockField = {
  key: keyof BuilderNodeProps
  label: string
  kind: BlockFieldKind
  placeholder?: string
  options?: { value: string; label: string }[]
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

/**
 * The single source of truth for the block library: the palette, the inspector
 * and `createNode` all derive from this list.
 */
export const BLOCK_SPECS: BlockSpec[] = [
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
      { key: 'level', label: 'Size', kind: 'select', options: HEADING_LEVELS }
    ]
  },
  {
    type: 'text',
    label: 'Text',
    description: 'Paragraph of copy',
    icon: 'M4 6h16M4 12h12M4 18h8',
    inline: { key: 'content', multiline: true },
    fields: [{ key: 'content', label: 'Paragraph', kind: 'textarea' }]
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
    type: 'list',
    label: 'List',
    description: 'Bulleted list',
    icon: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
    fields: [{ key: 'items', label: 'Items (one per line)', kind: 'list' }]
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
  },
  {
    type: 'quote',
    label: 'Quote',
    description: 'Testimonial',
    icon: 'M6 8h5v5H6zM13 8h5v5h-5zM6 13c0 2 1.5 3 3.5 3M13 13c0 2 1.5 3 3.5 3',
    premium: true,
    inline: { key: 'content', multiline: true },
    fields: [
      { key: 'content', label: 'Quote', kind: 'textarea' },
      { key: 'author', label: 'Attribution', kind: 'text', placeholder: 'Ada Lovelace, CTO' }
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
    type: 'hero',
    label: 'Hero',
    description: 'Headline + button',
    icon: 'M4 5h16v6H4zM4 14h10M4 18h7',
    premium: true,
    inline: { key: 'content' },
    fields: [
      { key: 'content', label: 'Title', kind: 'textarea' },
      { key: 'subtitle', label: 'Subtitle', kind: 'textarea' },
      { key: 'label', label: 'Button label', kind: 'text' },
      { key: 'href', label: 'Button link', kind: 'url', placeholder: 'https://…' }
    ]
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

/** Starting properties for a freshly added block. */
const DEFAULT_PROPS: Record<NodeType, BuilderNodeProps> = {
  heading: { content: 'A headline that lands', level: 'h2' },
  text: { content: 'Write something compelling…' },
  button: { label: 'Get started', href: '' },
  image: { src: '/placeholder.svg', alt: 'Image' },
  list: { items: ['First item', 'Second item', 'Third item'] },
  divider: {},
  spacer: { size: 'md' },
  quote: { content: 'The best way to predict the future is to invent it.', author: 'Alan Kay' },
  video: { src: '', alt: '' },
  hero: {
    content: 'Build something people love',
    subtitle: 'Launch a polished site in minutes — no code required.',
    label: 'Get started',
    href: ''
  }
}

function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2)
}

export function createNode(type: NodeType): BuilderNode {
  return { id: newId(), type, props: { ...DEFAULT_PROPS[type] } }
}

/** Copy a node with a fresh id, keeping its type and current content. */
export function cloneNode(node: BuilderNode): BuilderNode {
  return { id: newId(), type: node.type, props: { ...node.props } }
}
