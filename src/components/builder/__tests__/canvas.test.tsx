import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, fireEvent, cleanup } from '@testing-library/react'
import { DndContext } from '@dnd-kit/core'
import { BuilderCanvas } from '../../builder/BuilderCanvas'
import type { BuilderNode } from '../../builder/types'

afterEach(cleanup)

const heading: BuilderNode = { id: 'a', type: 'heading', props: { content: 'Hello' } }
const text: BuilderNode = { id: 'b', type: 'text', props: { content: 'Body' } }

function setup(
  nodes: BuilderNode[],
  props: { selectedId?: string | null; editingId?: string | null } = {}
) {
  const onSelect = vi.fn()
  const onRemove = vi.fn()
  const onMove = vi.fn()
  const onDuplicate = vi.fn()
  const onStartEdit = vi.fn()
  const onEndEdit = vi.fn()
  const onInlineChange = vi.fn()
  const utils = render(
    <DndContext>
      <BuilderCanvas
        nodes={nodes}
        selectedId={props.selectedId ?? null}
        editingId={props.editingId ?? null}
        onSelect={onSelect}
        onRemove={onRemove}
        onMove={onMove}
        onDuplicate={onDuplicate}
        onStartEdit={onStartEdit}
        onEndEdit={onEndEdit}
        onInlineChange={onInlineChange}
      />
    </DndContext>
  )
  return {
    ...utils,
    onSelect,
    onRemove,
    onMove,
    onDuplicate,
    onStartEdit,
    onEndEdit,
    onInlineChange
  }
}

describe('BuilderCanvas block controls', () => {
  it('selects a block when its body is clicked', () => {
    const { getByLabelText, onSelect } = setup([heading])
    fireEvent.click(getByLabelText('Select Heading block'))
    expect(onSelect).toHaveBeenCalledWith('a')
  })

  it('disables move-up on the first block and move-down on the last', () => {
    const { getByLabelText } = setup([heading, text])
    expect((getByLabelText('Move Heading block up') as HTMLButtonElement).disabled).toBe(true)
    expect((getByLabelText('Move Text block down') as HTMLButtonElement).disabled).toBe(true)
    expect((getByLabelText('Move Heading block down') as HTMLButtonElement).disabled).toBe(false)
  })

  it('requests a move, duplicate and remove through the toolbar', () => {
    const { getByLabelText, onMove, onDuplicate, onRemove } = setup([heading, text])
    fireEvent.click(getByLabelText('Move Heading block down'))
    expect(onMove).toHaveBeenCalledWith('a', 1)
    fireEvent.click(getByLabelText('Duplicate Heading block'))
    expect(onDuplicate).toHaveBeenCalledWith('a')
    fireEvent.click(getByLabelText('Remove Heading block'))
    expect(onRemove).toHaveBeenCalledWith('a')
  })

  it('starts inline editing on double-click', () => {
    const { getByLabelText, onStartEdit } = setup([heading])
    fireEvent.doubleClick(getByLabelText('Select Heading block'))
    expect(onStartEdit).toHaveBeenCalledWith('a')
  })
})

describe('inline editing', () => {
  it('commits an edited value on Enter', () => {
    const { getByRole, onInlineChange } = setup([heading], { editingId: 'a' })
    const box = getByRole('textbox')
    box.textContent = 'Goodbye'
    fireEvent.keyDown(box, { key: 'Enter' })
    expect(onInlineChange).toHaveBeenCalledWith('a', { content: 'Goodbye' })
  })

  it('commits an edited value on blur', () => {
    const { getByRole, onInlineChange, onEndEdit } = setup([heading], { editingId: 'a' })
    const box = getByRole('textbox')
    box.textContent = 'Goodbye'
    fireEvent.blur(box)
    expect(onInlineChange).toHaveBeenCalledWith('a', { content: 'Goodbye' })
    expect(onEndEdit).toHaveBeenCalled()
  })

  it('cancels on Escape without changing the value', () => {
    const { getByRole, onInlineChange, onEndEdit } = setup([heading], { editingId: 'a' })
    const box = getByRole('textbox')
    box.textContent = 'Discarded'
    fireEvent.keyDown(box, { key: 'Escape' })
    expect(onInlineChange).not.toHaveBeenCalled()
    expect(onEndEdit).toHaveBeenCalled()
  })

  it('does not commit when the text is unchanged', () => {
    const { getByRole, onInlineChange, onEndEdit } = setup([heading], { editingId: 'a' })
    fireEvent.blur(getByRole('textbox'))
    expect(onInlineChange).not.toHaveBeenCalled()
    expect(onEndEdit).toHaveBeenCalled()
  })
})
