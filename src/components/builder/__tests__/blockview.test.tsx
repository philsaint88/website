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

  it('applies centered alignment when requested', () => {
    const { getByRole } = renderBlock({
      id: 'h',
      type: 'heading',
      props: { content: 'Centered', align: 'center' }
    })
    expect(getByRole('heading', { name: 'Centered' }).className).toContain('text-center')
  })

  it('renders the features grid and skips empty entries', () => {
    const { getByRole, getByText, queryByText } = renderBlock({
      id: 'f',
      type: 'features',
      props: {
        content: 'What we do',
        subtitle: 'Small team, big output',
        entries: [
          { title: 'Design', body: 'Polished interfaces' },
          { title: 'Build', body: 'Fast sites' },
          { title: '', body: '' }
        ]
      }
    })
    expect(getByRole('heading', { name: 'What we do' })).toBeTruthy()
    expect(getByText('Polished interfaces')).toBeTruthy()
    expect(getByText('Build')).toBeTruthy()
    expect(queryByText('03')).toBeNull()
  })

  it('shows a hint when a features block has no entries', () => {
    const { getByText } = renderBlock({ id: 'f', type: 'features', props: { entries: [] } })
    expect(getByText('Add features in the inspector.')).toBeTruthy()
  })

  it('renders stats values and labels', () => {
    const { getByText } = renderBlock({
      id: 's',
      type: 'stats',
      props: {
        content: 'By the numbers',
        entries: [
          { title: '12k+', body: 'Sites shipped' },
          { title: '99.9%', body: 'Uptime' }
        ]
      }
    })
    expect(getByText('12k+')).toBeTruthy()
    expect(getByText('Sites shipped')).toBeTruthy()
    const empty = renderBlock({ id: 's2', type: 'stats', props: {} })
    expect(empty.getByText('Add stats in the inspector.')).toBeTruthy()
  })

  it('renders CTA banners with a centered button', () => {
    const { container, getByRole, getByText } = renderBlock({
      id: 'c',
      type: 'cta',
      props: {
        content: 'Ready?',
        subtitle: 'Start today',
        label: 'Sign up',
        href: '/signup',
        align: 'center'
      }
    })
    expect(getByText('Start today')).toBeTruthy()
    expect(getByRole('link', { name: 'Sign up' }).getAttribute('href')).toBe('/signup')
    expect(container.querySelector('section')?.className).toContain('text-center')
  })

  it('renders FAQ entries as expandable details', () => {
    const { container, getByText } = renderBlock({
      id: 'q',
      type: 'faq',
      props: {
        content: 'Questions',
        entries: [{ title: 'Is it free?', body: 'Yes, to start.' }]
      }
    })
    const details = container.querySelector('details')
    expect(details).toBeTruthy()
    expect(details?.hasAttribute('open')).toBe(false)
    expect(getByText('Is it free?')).toBeTruthy()
    expect(getByText('Yes, to start.')).toBeTruthy()

    cleanup()
    const editor = renderBlock(
      {
        id: 'q2',
        type: 'faq',
        props: { entries: [{ title: 'Q', body: 'A' }] }
      },
      'editor'
    )
    expect(editor.container.querySelector('details')?.hasAttribute('open')).toBe(true)
  })

  it('renders hero eyebrows and section tone panels', () => {
    const hero = renderBlock({
      id: 'hero',
      type: 'hero',
      props: { eyebrow: 'New · v2', content: 'Title', tone: 'muted' }
    })
    expect(hero.getByText('New · v2')).toBeTruthy()
    expect(hero.container.querySelector('section')?.className).toContain('bg-surface')
    cleanup()

    const features = renderBlock({
      id: 'f',
      type: 'features',
      props: { tone: 'gradient', entries: [{ title: 'One' }] }
    })
    expect(features.container.querySelector('section')?.className).toContain('gradient')
  })

  it('scopes internal links under the published site slug', () => {
    const { getByRole } = render(
      <BlockView
        node={{
          id: 'nav',
          type: 'navbar',
          props: {
            content: 'Northstar',
            items: ['About | /about', 'Contact | /contact', 'Docs | https://docs.example.com'],
            label: 'Get in touch',
            href: '/contact'
          }
        }}
        surface="published"
        siteSlug="northstar"
      />
    )
    expect(getByRole('link', { name: 'About' }).getAttribute('href')).toBe('/northstar/about')
    expect(getByRole('link', { name: 'Contact' }).getAttribute('href')).toBe('/northstar/contact')
    expect(getByRole('link', { name: 'Get in touch' }).getAttribute('href')).toBe(
      '/northstar/contact'
    )
    expect(getByRole('link', { name: 'Docs' }).getAttribute('href')).toBe(
      'https://docs.example.com'
    )
  })

  it('renders the navigation bar with safe links and CTA', () => {
    const node = {
      id: 'nav',
      type: 'navbar' as const,
      props: {
        content: 'Northstar',
        items: ['Product | #product', 'Docs | https://docs.example.com', 'Plain'],
        label: 'Start free',
        href: '/signup'
      }
    }
    const published = renderBlock(node)
    expect(published.getByText('Northstar')).toBeTruthy()
    expect(published.getByRole('link', { name: 'Product' }).getAttribute('href')).toBe('#product')
    const external = published.getByRole('link', { name: 'Docs' })
    expect(external.getAttribute('href')).toBe('https://docs.example.com')
    expect(external.getAttribute('target')).toBe('_blank')
    expect(published.getByRole('link', { name: 'Start free' }).getAttribute('href')).toBe('/signup')
    cleanup()

    const editor = renderBlock(node, 'editor')
    expect(editor.queryByRole('link')).toBeNull()
  })

  it('renders the footer with links and small print', () => {
    const { getByText, getByRole } = renderBlock({
      id: 'foot',
      type: 'footer',
      props: {
        content: 'Northstar',
        subtitle: 'Operations analytics',
        items: ['Pricing | #pricing'],
        alt: '© 2026 Northstar'
      }
    })
    expect(getByText('Operations analytics')).toBeTruthy()
    expect(getByRole('link', { name: 'Pricing' }).getAttribute('href')).toBe('#pricing')
    expect(getByText('© 2026 Northstar')).toBeTruthy()
  })

  it('renders split blocks with bullets, image and button', () => {
    const { getByText, getByRole, getByAltText } = renderBlock({
      id: 'split',
      type: 'split',
      props: {
        eyebrow: 'Overview',
        content: 'Turn data into decisions',
        subtitle: 'A focused layout',
        items: ['Live dashboards', 'Audit trail'],
        label: 'Explore',
        href: '/product',
        src: '/uploads/chart.png',
        alt: 'Chart preview',
        mediaSide: 'right'
      }
    })
    expect(getByText('Turn data into decisions')).toBeTruthy()
    expect(getByText('Live dashboards')).toBeTruthy()
    expect(getByAltText('Chart preview').getAttribute('src')).toBe('/uploads/chart.png')
    expect(getByRole('link', { name: 'Explore' }).getAttribute('href')).toBe('/product')
  })

  it('renders logo clouds and skips empty names', () => {
    const { getByText, queryByText } = renderBlock({
      id: 'logos',
      type: 'logos',
      props: {
        content: 'Trusted by',
        entries: [{ title: 'Arc' }, { title: 'Northwind' }, { title: '' }]
      }
    })
    expect(getByText('Trusted by')).toBeTruthy()
    expect(getByText('Northwind')).toBeTruthy()
    expect(queryByText('03')).toBeNull()
  })

  it('renders a gallery of safe images and skips invalid sources', () => {
    const { container, getByAltText } = renderBlock({
      id: 'g',
      type: 'gallery',
      props: {
        content: 'Selected work',
        items: ['/uploads/a.png', 'javascript:alert(1)', 'https://cdn.example.com/b.png']
      }
    })
    expect(container.querySelectorAll('img')).toHaveLength(2)
    expect(getByAltText('Gallery image 1').getAttribute('src')).toBe('/uploads/a.png')
    const second = getByAltText('Gallery image 2')
    expect(second.getAttribute('src')).toBe('https://cdn.example.com/b.png')
    expect(second.getAttribute('data-unoptimized')).toBe('true')
  })

  it('renders pricing plans with meta, points and featured pricing', () => {
    const { getAllByText, getAllByRole, getByText } = renderBlock({
      id: 'p',
      type: 'pricing',
      props: {
        eyebrow: 'Pricing',
        content: 'Plans',
        entries: [
          { title: 'Starter', meta: '$0/mo', body: 'Solo', points: ['One site'] },
          { title: 'Pro', meta: '$29/mo', body: 'Teams', points: ['Unlimited sites', 'Domains'] },
          { title: 'Enterprise', meta: 'Custom', body: 'Scale', points: ['SSO'] }
        ],
        label: 'Choose plan',
        href: '/signup'
      }
    })
    expect(getByText('$29/mo')).toBeTruthy()
    expect(getByText('Unlimited sites')).toBeTruthy()
    expect(getAllByText('Most popular')).toHaveLength(1)
    const planLinks = getAllByRole('link', { name: 'Choose plan' })
    expect(planLinks).toHaveLength(3)
    expect(planLinks[0].getAttribute('href')).toBe('/signup')

    const empty = renderBlock({ id: 'p2', type: 'pricing', props: {} })
    expect(empty.getByText('Add plans in the inspector.')).toBeTruthy()
  })

  it('renders testimonials, team, process and announcement blocks', () => {
    const testimonials = renderBlock({
      id: 't',
      type: 'testimonials',
      props: {
        content: 'Customer stories',
        entries: [{ title: 'Dana', meta: 'VP Finance', body: 'Saved us a week every month' }]
      }
    })
    expect(testimonials.getByText(/Saved us a week every month/)).toBeTruthy()
    expect(testimonials.getByText('Dana')).toBeTruthy()
    cleanup()

    const team = renderBlock({
      id: 'tm',
      type: 'team',
      props: {
        content: 'Our people',
        entries: [{ title: 'Ada Lovelace', meta: 'Partner', body: 'Bio' }]
      }
    })
    expect(team.getByText('AL')).toBeTruthy()
    expect(team.getByText('Ada Lovelace')).toBeTruthy()
    cleanup()

    const steps = renderBlock({
      id: 's',
      type: 'steps',
      props: { entries: [{ title: 'Discover', body: 'We listen' }] }
    })
    expect(steps.getByText('STEP 01')).toBeTruthy()
    cleanup()

    const announcement = renderBlock({
      id: 'a',
      type: 'announcement',
      props: { eyebrow: 'New', content: 'Now in beta', label: 'Join', href: '/signup' }
    })
    expect(announcement.getByText('Now in beta')).toBeTruthy()
    expect(announcement.getByRole('link', { name: 'Join' }).getAttribute('href')).toBe('/signup')
  })
})
