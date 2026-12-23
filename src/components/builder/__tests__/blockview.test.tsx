import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, cleanup } from '@testing-library/react'
import type { BuilderNode } from '../types'

vi.mock('next/image', () => ({
  default: (props: Record<string, unknown>) => {
    const { unoptimized, priority, fill, ...rest } = props
    return (
      // eslint-disable-next-line @next/next/no-img-element, jsx-a11y/alt-text
      <img {...(rest as Record<string, unknown>)} data-unoptimized={String(Boolean(unoptimized))} />
    )
  }
}))
vi.mock('next/link', () => ({
  default: ({
    children,
    href,
    ...rest
  }: {
    children: React.ReactNode
    href: string
    [key: string]: unknown
  }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  )
}))

import { BlockView, toEmbedUrl } from '../BlockView'

afterEach(cleanup)

function renderBlock(node: BuilderNode, surface: 'editor' | 'published' = 'published') {
  return render(<BlockView node={node} surface={surface} />)
}

describe('toEmbedUrl', () => {
  it('normalises YouTube and Vimeo URLs', () => {
    expect(toEmbedUrl('https://www.youtube.com/watch?v=abc')).toBe(
      'https://www.youtube.com/embed/abc'
    )
    expect(toEmbedUrl('https://youtu.be/abc')).toBe('https://www.youtube.com/embed/abc')
    expect(toEmbedUrl('https://youtube.com/shorts/abc')).toBe('https://www.youtube.com/embed/abc')
    expect(toEmbedUrl('https://vimeo.com/12345')).toBe('https://player.vimeo.com/video/12345')
  })

  it('rejects non-video and malformed URLs', () => {
    expect(toEmbedUrl('')).toBeNull()
    expect(toEmbedUrl('not a url')).toBeNull()
    expect(toEmbedUrl('https://example.com/video')).toBeNull()
  })
})

describe('BlockView', () => {
  it('renders headings at the requested level', () => {
    const { getByRole } = renderBlock({
      id: 'h',
      type: 'heading',
      props: { content: 'Title', level: 'h1' }
    })
    expect(getByRole('heading', { level: 1, name: 'Title' })).toBeTruthy()
  })

  it('renders text and lists', () => {
    const { getByText, getAllByRole } = renderBlock({
      id: 'l',
      type: 'list',
      props: { items: ['One', 'Two', ' '] }
    })
    expect(getAllByRole('listitem')).toHaveLength(2)
    expect(getByText('One')).toBeTruthy()
  })

  it('renders safe links and refuses unsafe schemes', () => {
    const external = renderBlock({
      id: 'b1',
      type: 'button',
      props: { label: 'Go', href: 'https://example.com' }
    })
    expect(external.getByRole('link', { name: 'Go' }).getAttribute('target')).toBe('_blank')
    cleanup()

    const internal = renderBlock({
      id: 'b2',
      type: 'button',
      props: { label: 'About', href: '/about' }
    })
    expect(internal.getByRole('link', { name: 'About' }).getAttribute('href')).toBe('/about')
    cleanup()

    const unsafe = renderBlock({
      id: 'b3',
      type: 'button',
      props: { label: 'Bad', href: 'javascript:alert(1)' }
    })
    expect(unsafe.queryByRole('link')).toBeNull()
    expect(unsafe.getByText('Bad')).toBeTruthy()
  })

  it('renders editor buttons as non-interactive labels', () => {
    const { queryByRole, getByText } = renderBlock(
      { id: 'b', type: 'button', props: { label: 'Go', href: '/x' } },
      'editor'
    )
    expect(queryByRole('link')).toBeNull()
    expect(getByText('Go')).toBeTruthy()
  })

  it('unoptimizes external images and falls back on unsafe sources', () => {
    const external = renderBlock({
      id: 'i1',
      type: 'image',
      props: { src: 'https://cdn.example.com/a.png', alt: 'A' }
    })
    const extImg = external.getByAltText('A')
    expect(extImg.getAttribute('data-unoptimized')).toBe('true')
    cleanup()

    const local = renderBlock({
      id: 'i2',
      type: 'image',
      props: { src: '/uploads/a.png', alt: 'B' }
    })
    expect(local.getByAltText('B').getAttribute('data-unoptimized')).toBe('false')
    cleanup()

    const bad = renderBlock({
      id: 'i3',
      type: 'image',
      props: { src: 'javascript:alert(1)', alt: 'C' }
    })
    expect(bad.getByAltText('C').getAttribute('src')).toBe('/placeholder.svg')
  })

  it('renders divider, spacer and quote blocks', () => {
    const divider = renderBlock({ id: 'd', type: 'divider', props: {} })
    expect(divider.container.querySelector('hr')).toBeTruthy()
    cleanup()

    const spacer = renderBlock({ id: 's', type: 'spacer', props: { size: 'lg' } })
    expect(spacer.container.querySelector('[aria-hidden="true"]')).toBeTruthy()
    cleanup()

    const quote = renderBlock({
      id: 'q',
      type: 'quote',
      props: { content: 'Wise words', author: 'Ada' }
    })
    expect(quote.getByText('Wise words')).toBeTruthy()
    expect(quote.getByText('— Ada')).toBeTruthy()
  })

  it('embeds videos only on the published surface', () => {
    const node: BuilderNode = {
      id: 'v',
      type: 'video',
      props: { src: 'https://www.youtube.com/watch?v=abc', alt: 'Talk' }
    }
    const published = renderBlock(node, 'published')
    const iframe = published.container.querySelector('iframe')
    expect(iframe?.getAttribute('src')).toBe('https://www.youtube.com/embed/abc')
    expect(published.getByText('Talk')).toBeTruthy()
    cleanup()

    const editor = renderBlock(node, 'editor')
    expect(editor.container.querySelector('iframe')).toBeNull()
    expect(editor.getByText('Video')).toBeTruthy()
  })

  it('renders hero blocks with title, subtitle and button', () => {
    const { getByRole, getByText } = renderBlock({
      id: 'hero',
      type: 'hero',
      props: { content: 'Big idea', subtitle: 'Sub', label: 'Start', href: '/signup' }
    })
    expect(getByRole('heading', { name: 'Big idea' })).toBeTruthy()
    expect(getByText('Sub')).toBeTruthy()
    expect(getByRole('link', { name: 'Start' }).getAttribute('href')).toBe('/signup')
  })
})
