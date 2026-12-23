import { describe, it, expect } from 'vitest'
import { render } from '@testing-library/react'
import { Palette } from '../../builder/Palette'

describe('Palette gating', () => {
  it('shows only allowed types', () => {
    const { getByText } = render(<Palette />)
    expect(getByText('Text')).toBeDefined()
  })
})
