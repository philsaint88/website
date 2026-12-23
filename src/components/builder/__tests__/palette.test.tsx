import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, fireEvent, cleanup } from '@testing-library/react'
import { Palette } from '../../builder/Palette'

afterEach(cleanup)

describe('Palette gating', () => {
  it('shows only allowed types', () => {
    const { getByText } = render(<Palette onAdd={() => {}} />)
    expect(getByText('Text')).toBeDefined()
  })

  it('hides types that are not allowed', () => {
    const { queryByText } = render(<Palette allowedTypes={['text']} onAdd={() => {}} />)
    expect(queryByText('Button')).toBeNull()
    expect(queryByText('Image')).toBeNull()
  })

  it('adds a block through the keyboard-accessible button', () => {
    const onAdd = vi.fn()
    const { getByLabelText } = render(<Palette onAdd={onAdd} />)
    fireEvent.click(getByLabelText('Add Text block'))
    expect(onAdd).toHaveBeenCalledWith('text')
  })
})
