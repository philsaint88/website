import { z } from 'zod'

export const nodeTypeSchema = z.enum(['text', 'button', 'image'])

export type NodeType = z.infer<typeof nodeTypeSchema>

export const nodePropsSchema = z.object({
  content: z.string().max(5000).optional(),
  label: z.string().max(200).optional(),
  src: z.string().max(2048).optional(),
  alt: z.string().max(500).optional()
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

export const PALETTE_ITEMS: { type: NodeType; label: string; description: string }[] = [
  { type: 'text', label: 'Text', description: 'Heading or paragraph' },
  { type: 'button', label: 'Button', description: 'Call to action' },
  { type: 'image', label: 'Image', description: 'Picture or media' }
]

export function createNode(type: NodeType): BuilderNode {
  const id =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : Math.random().toString(36).slice(2)
  const props: BuilderNodeProps =
    type === 'text'
      ? { content: 'Write something compelling…' }
      : type === 'button'
        ? { label: 'Get started' }
        : { src: 'https://via.placeholder.com/600', alt: 'Image' }
  return { id, type, props }
}
