import { describe, it, expect } from 'vitest'
import {
  nodeTreeSchema,
  builderNodeSchema,
  nodeTypeSchema,
  createNode,
  cloneNode,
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
    expect(builderNodeSchema.safeParse({ id: 'a', type: 'carousel', props: {} }).success).toBe(
      false
    )
  })

  it('accepts every block type in the library', () => {
    for (const type of nodeTypeSchema.options) {
      expect(builderNodeSchema.safeParse({ id: 'a', type, props: {} }).success).toBe(true)
    }
  })

  it('defaults `props` to an empty object', () => {
    const parsed = builderNodeSchema.parse({ id: 'a', type: 'text' })
    expect(parsed.props).toEqual({})
  })

  it('rejects props that exceed their length bounds', () => {
    const tooLong = { id: 'a', type: 'text', props: { content: 'x'.repeat(5001) } }
    expect(builderNodeSchema.safeParse(tooLong).success).toBe(false)
  })

  it('validates structured entries and alignment', () => {
    const node = {
      id: 'a',
      type: 'features',
      props: {
        align: 'center',
        entries: [
          { title: 'One', body: 'First' },
          { title: 'Two', body: 'Second' }
        ]
      }
    }
    expect(builderNodeSchema.safeParse(node).success).toBe(true)

    const tooMany = {
      id: 'a',
      type: 'features',
      props: { entries: Array.from({ length: 13 }, () => ({ title: 'x' })) }
    }
    expect(builderNodeSchema.safeParse(tooMany).success).toBe(false)
    expect(
      builderNodeSchema.safeParse({ id: 'a', type: 'heading', props: { align: 'right' } }).success
    ).toBe(false)
  })
})

describe('createNode', () => {
  it('produces a schema-valid node for every palette type', () => {
    for (const item of PALETTE_ITEMS) {
      expect(builderNodeSchema.safeParse(createNode(item.type)).success).toBe(true)
    }
  })
})

describe('cloneNode', () => {
  it('keeps the type and content but issues a fresh id', () => {
    const original = createNode('heading')
    original.props.content = 'Original'
    const copy = cloneNode(original)
    expect(copy.type).toBe('heading')
    expect(copy.props).toMatchObject({ content: 'Original' })
    expect(copy.id).not.toBe(original.id)
  })

  it('does not alias the original props', () => {
    const original = createNode('text')
    const copy = cloneNode(original)
    copy.props.content = 'Changed'
    expect(original.props.content).not.toBe('Changed')
  })
})

describe('PALETTE_ITEMS', () => {
  it('covers every supported node type exactly once', () => {
    const types = PALETTE_ITEMS.map((item) => item.type).sort()
    expect(types).toEqual([...nodeTypeSchema.options].sort() as NodeType[])
  })
})
