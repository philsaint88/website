import { describe, it, expect } from 'vitest'
import {
  nodeTreeSchema,
  builderNodeSchema,
  nodeTypeSchema,
  createNode,
  PALETTE_ITEMS,
  type NodeType
} from '../types'

describe('nodeTreeSchema', () => {
  it('accepts a valid tree', () => {
    const result = nodeTreeSchema.safeParse([{ id: 'a', type: 'text', props: { content: 'hi' } }])
    expect(result.success).toBe(true)
  })

  it('rejects more than 200 nodes', () => {
    const nodes = Array.from({ length: 201 }, (_, i) => ({
      id: String(i),
      type: 'text',
      props: {}
    }))
    expect(nodeTreeSchema.safeParse(nodes).success).toBe(false)
  })
})

describe('builderNodeSchema', () => {
  it('rejects unknown node types', () => {
    expect(builderNodeSchema.safeParse({ id: 'a', type: 'video', props: {} }).success).toBe(false)
  })

  it('defaults `props` to an empty object', () => {
    const parsed = builderNodeSchema.parse({ id: 'a', type: 'text' })
    expect(parsed.props).toEqual({})
  })

  it('rejects props that exceed their length bounds', () => {
    const tooLong = { id: 'a', type: 'text', props: { content: 'x'.repeat(5001) } }
    expect(builderNodeSchema.safeParse(tooLong).success).toBe(false)
  })
})

describe('createNode', () => {
  it('produces a schema-valid node for every palette type', () => {
    for (const item of PALETTE_ITEMS) {
      expect(builderNodeSchema.safeParse(createNode(item.type)).success).toBe(true)
    }
  })
})

describe('PALETTE_ITEMS', () => {
  it('covers every supported node type exactly once', () => {
    const types = PALETTE_ITEMS.map((item) => item.type).sort()
    expect(types).toEqual([...nodeTypeSchema.options].sort() as NodeType[])
  })
})
