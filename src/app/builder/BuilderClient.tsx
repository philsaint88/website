'use client'
import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { DndContext, PointerSensor, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core'
import { arrayMove } from '@dnd-kit/sortable'
import clsx from 'clsx'
import { Palette } from '@/components/builder/Palette'
import { BuilderCanvas } from '@/components/builder/BuilderCanvas'
import { Preview } from '@/components/builder/Preview'
import { Inspector } from '@/components/builder/Inspector'
import {
  cloneNode,
  createNode,
  getBlockSpec,
  type BuilderNode,
  type BuilderNodeProps,
  type NodeType
} from '@/components/builder/types'
import { normalizePagePath } from '@/lib/pages'
import {
  savePage,
  publishSite,
  unpublishSite,
  restoreVersion,
  createPage,
  deletePage
} from './actions'

type Status = 'idle' | 'saving' | 'saved' | 'error'

type VersionSummary = { id: string; version: number; createdAt: string }
type PageStarter = 'blank' | 'about' | 'services' | 'contact' | 'portfolio'
const PAGE_STARTER_PATHS: Record<PageStarter, string> = {
  blank: '/new-page',
  about: '/about',
  services: '/services',
  contact: '/contact',
  portfolio: '/work'
}

function buildPageStarter(
  starter: PageStarter,
  path: string,
  currentNodes: BuilderNode[],
  pagePaths: string[],
  allowedTypes: string[]
): BuilderNode[] {
  if (starter === 'blank') return []
  const make = (type: NodeType, props: Partial<BuilderNodeProps> = {}): BuilderNode | null => {
    if (!allowedTypes.includes(type)) return null
    const node = createNode(type)
    return { ...node, props: { ...node.props, ...props } }
  }
  const titleForPath = (value: string) => {
    if (value === '/') return 'Home'
    const segments = value.split('/').filter(Boolean)
    const lastSegment = segments[segments.length - 1] ?? 'page'
    return lastSegment.replace(/[-_]/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase())
  }
  const paths = Array.from(new Set([...pagePaths, path]))
  const navSource = currentNodes.find((node) => node.type === 'navbar')
  const footerSource = currentNodes.find((node) => node.type === 'footer')
  const nav = navSource ? cloneNode(navSource) : createNode('navbar')
  nav.props.items = paths.map((value) => `${titleForPath(value)} | ${value}`)
  const footer = footerSource ? cloneNode(footerSource) : createNode('footer')
  footer.props.items = paths.map((value) => `${titleForPath(value)} | ${value}`)
  const heroCopy: Record<Exclude<PageStarter, 'blank'>, [string, string]> = {
    about: [
      'A clear point of view, built around people',
      'The principles, people and perspective behind the work.'
    ],
    services: [
      'Expertise for the work ahead',
      'Explore practical ways to move your next project forward.'
    ],
    contact: [
      'Let’s start with a conversation',
      'Share a little about what you need. We’ll help define a useful next step.'
    ],
    portfolio: [
      'Selected work, thoughtfully made',
      'A closer look at the projects, choices and craft behind the outcomes.'
    ]
  }
  const [headline, subtitle] = heroCopy[starter]
  const nodes: BuilderNode[] = [nav]
  const hero = make('hero', {
    eyebrow: titleForPath(path),
    content: headline,
    subtitle,
    label: starter === 'contact' ? 'Get in touch' : 'Start a conversation',
    href: '/contact',
    src: '',
    heroLayout: starter === 'portfolio' ? 'editorial' : 'split'
  })
  if (hero) nodes.push(hero)

  if (starter === 'about') {
    const intro = make('text', {
      content:
        'Good work starts with listening closely, making the important choices visible, and staying accountable for the details.',
      align: 'left'
    })
    const values = make('features', {
      eyebrow: 'What guides us',
      content: 'A practical foundation for lasting work',
      entries: [
        {
          title: 'Start with context',
          body: 'Understand the people, place and constraints before choosing a direction.'
        },
        {
          title: 'Make it useful',
          body: 'Turn a clear point of view into experiences people can understand and use.'
        },
        {
          title: 'Stay accountable',
          body: 'Keep decisions, progress and next steps visible throughout the work.'
        }
      ]
    })
    if (intro) nodes.push(intro)
    if (values) nodes.push(values)
    else {
      const principles = make('list', {
        items: [
          'Start with a clear understanding of people and context.',
          'Make important choices easy to see and explain.',
          'Keep progress and next steps visible.'
        ]
      })
      if (principles) nodes.push(principles)
    }
  } else if (starter === 'services') {
    const services = make('features', {
      eyebrow: 'Capabilities',
      content: 'Ways we can work together',
      entries: [
        {
          title: 'Strategy',
          body: 'Clarify the audience, opportunity and priorities that shape the brief.'
        },
        {
          title: 'Design',
          body: 'Build a coherent identity and page system around the strongest story.'
        },
        { title: 'Delivery', body: 'Prepare the site, content and details for a confident launch.' }
      ]
    })
    const process = make('steps', {
      eyebrow: 'How it works',
      content: 'A clear path from brief to launch',
      entries: [
        { title: 'Discover', body: 'Align on goals, audience, content and constraints.' },
        { title: 'Shape', body: 'Agree on the story, structure and visual direction.' },
        { title: 'Deliver', body: 'Build, review and prepare the complete site for launch.' }
      ]
    })
    if (services) nodes.push(services)
    else {
      const serviceList = make('list', {
        items: [
          'Strategy — clarify the audience, opportunity and priorities.',
          'Design — shape the identity, content and page system.',
          'Delivery — build, review and prepare the site for launch.'
        ]
      })
      if (serviceList) nodes.push(serviceList)
    }
    if (process) nodes.push(process)
    else {
      const processCopy = make('text', {
        content:
          'Work moves through discovery, design and delivery. Add the milestones, timing and people involved in your process.'
      })
      if (processCopy) nodes.push(processCopy)
    }
  } else if (starter === 'contact') {
    const contact = make('contact', {
      eyebrow: 'Contact',
      content: 'Choose the best way to reach us',
      subtitle: 'Replace these clearly marked examples with your real contact details.',
      entries: [
        { title: 'Email', meta: 'hello@yourdomain.com', body: 'Add the address your team checks.' },
        { title: 'Phone', meta: '+1 555 0100', body: 'Add your number and response hours.' },
        {
          title: 'Location',
          meta: 'Your business address',
          body: 'Add directions or appointment details.'
        }
      ]
    })
    if (contact) nodes.push(contact)
    const faq = make('faq', {
      content: 'Before you get in touch',
      entries: [
        {
          title: 'What should I include?',
          body: 'Share your goal, timing and any useful background. A short note is enough to begin.'
        },
        {
          title: 'When will I hear back?',
          body: 'Add your usual response window here so people know what to expect.'
        }
      ]
    })
    if (faq) nodes.push(faq)
  } else {
    const work = make('gallery', {
      eyebrow: 'Selected work',
      content: 'Projects shaped around the brief',
      subtitle: 'Replace these images with projects you are proud to share.',
      items: ['/placeholder.svg', '/placeholder.svg', '/placeholder.svg']
    })
    const note = make('text', {
      content:
        'Add a short case study for each project: the challenge, the decisions you made and what changed.'
    })
    if (work) nodes.push(work)
    else {
      const projectList = make('list', {
        items: [
          'Project name — describe the challenge and work delivered.',
          'Project name — show the decisions, craft and outcome.',
          'Project name — add a short case study and a real visual.'
        ]
      })
      if (projectList) nodes.push(projectList)
    }
    if (note) nodes.push(note)
  }

  const cta = make('cta', {
    eyebrow: 'Next step',
    content: 'Have a project in mind?',
    subtitle: 'Tell us what you are working on and where you need a hand.',
    label: 'Get in touch',
    href: '/contact'
  })
  if (starter !== 'contact' && cta) nodes.push(cta)
  nodes.push(footer)
  return nodes
}

/** Undo/redo stacks over the canvas node list. `present` is what's on screen. */
type NodeHistory = { past: BuilderNode[][]; present: BuilderNode[]; future: BuilderNode[][] }

/** How many canvas operations can be undone. */
const MAX_HISTORY = 50

/** Preview frame widths, so a page can be checked at each breakpoint. */
const DEVICE_WIDTHS = { desktop: '100%', tablet: '768px', mobile: '390px' } as const
type Device = keyof typeof DEVICE_WIDTHS
const DEVICES: Device[] = ['desktop', 'tablet', 'mobile']

export function BuilderClient({
  initialNodes,
  initialUpdatedAt,
  initialPath,
  pages,
  siteId,
  allowedTypes,
  slug,
  published,
  publishedAt,
  versions
}: {
  initialNodes: BuilderNode[]
  initialUpdatedAt: string | null
  initialPath: string
  pages: string[]
  siteId?: string
  allowedTypes: string[]
  slug: string | null
  published: boolean
  publishedAt: string | null
  versions: VersionSummary[]
}) {
  const router = useRouter()
  const [nodeHistory, setNodeHistory] = useState<NodeHistory>({
    past: [],
    present: initialNodes,
    future: []
  })
  const nodes = nodeHistory.present
  const [pagePaths, setPagePaths] = useState<string[]>(pages.length > 0 ? pages : ['/'])
  const [currentPath, setCurrentPath] = useState(initialPath)
  const [newPagePath, setNewPagePath] = useState('')
  const [newPageStarter, setNewPageStarter] = useState<PageStarter>('about')
  const [pageBusy, setPageBusy] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(initialNodes[0]?.id ?? null)
  // Block currently being edited in place on the canvas (a spec-declared field).
  const [editingId, setEditingId] = useState<string | null>(null)
  const [device, setDevice] = useState<Device>('desktop')
  const [status, setStatus] = useState<Status>('idle')
  const [saveError, setSaveError] = useState('')
  const [previewOpen, setPreviewOpen] = useState(false)
  const [isPublished, setIsPublished] = useState(published)
  const [liveSlug, setLiveSlug] = useState<string | null>(slug)
  const [history, setHistory] = useState<VersionSummary[]>(versions)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ tone: 'ok' | 'error'; text: string } | null>(null)
  const [announcement, setAnnouncement] = useState('')
  const [conflict, setConflict] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  // Tracks the active site id, including one created on the first save of a new site.
  const siteIdRef = useRef(siteId)
  // Last `updatedAt` the server reported for the draft page (optimistic-concurrency token).
  const updatedAtRef = useRef(initialUpdatedAt)
  const currentPathRef = useRef(initialPath)
  const nodesRef = useRef<BuilderNode[]>(nodes)
  const dirtyRef = useRef(false)
  const saveErrorRef = useRef('')
  currentPathRef.current = currentPath
  nodesRef.current = nodes

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }))

  async function saveNow(next: BuilderNode[], options?: { force?: boolean }): Promise<boolean> {
    if (timer.current) {
      clearTimeout(timer.current)
      timer.current = null
    }
    setStatus('saving')
    setSaveError('')
    const result = await savePage({
      siteId: siteIdRef.current,
      nodes: next,
      baseUpdatedAt: options?.force ? null : updatedAtRef.current,
      path: currentPathRef.current
    })
    if (result.ok) {
      siteIdRef.current = result.siteId
      updatedAtRef.current = result.updatedAt
      dirtyRef.current = false
      saveErrorRef.current = ''
      setConflict(false)
      setStatus('saved')
      return true
    }
    saveErrorRef.current = result.error
    setSaveError(result.error)
    setStatus('error')
    if (result.conflict) setConflict(true)
    return false
  }

  function persist(next: BuilderNode[]) {
    // Pause autosave while a conflict is unresolved so we don't loop on writes.
    if (conflict) return
    dirtyRef.current = true
    setStatus('saving')
    setSaveError('')
    if (timer.current) clearTimeout(timer.current)
    timer.current = setTimeout(() => {
      timer.current = null
      void saveNow(next)
    }, 600)
  }

  // Flush a pending debounced save when the builder unmounts (leaving the page,
  // switching pages) and warn before closing the tab with unsaved edits.
  useEffect(() => {
    function onBeforeUnload(event: BeforeUnloadEvent) {
      if (dirtyRef.current || timer.current) {
        event.preventDefault()
        event.returnValue = ''
      }
    }
    window.addEventListener('beforeunload', onBeforeUnload)
    return () => {
      window.removeEventListener('beforeunload', onBeforeUnload)
      if (timer.current) {
        clearTimeout(timer.current)
        timer.current = null
        if (dirtyRef.current) void saveNow(nodesRef.current)
      }
    }
    // Mount-only: refs hold the latest values.
  }, [])

  async function switchPage(target: string) {
    if (target === currentPath || pageBusy) return
    setPageBusy(true)
    try {
      const saved = await saveNow(nodes)
      if (!saved) {
        setNotice({
          tone: 'error',
          text: saveErrorRef.current || 'Save failed before switching pages.'
        })
        return
      }
      const id = siteIdRef.current
      if (!id) return
      router.push(`/builder?site=${encodeURIComponent(id)}&page=${encodeURIComponent(target)}`)
    } finally {
      setPageBusy(false)
    }
  }

  async function onAddPage() {
    const normalized = normalizePagePath(newPagePath || PAGE_STARTER_PATHS[newPageStarter])
    if (!normalized || normalized === '/') {
      setNotice({ tone: 'error', text: 'Enter a page path such as /about.' })
      return
    }
    if (pagePaths.includes(normalized)) {
      setNotice({ tone: 'error', text: 'A page with that path already exists.' })
      return
    }
    setPageBusy(true)
    setNotice(null)
    try {
      const saved = await saveNow(nodes)
      if (!saved) {
        setNotice({
          tone: 'error',
          text: saveErrorRef.current || 'Save failed before adding a page.'
        })
        return
      }
      const id = siteIdRef.current
      if (!id) return
      const pageNodes = buildPageStarter(newPageStarter, normalized, nodes, pagePaths, allowedTypes)
      const result = await createPage({ siteId: id, path: normalized, nodes: pageNodes })
      if (!result.ok) {
        setNotice({ tone: 'error', text: result.error })
        return
      }
      setPagePaths((prev) => [...prev, result.path].sort((a, b) => a.localeCompare(b)))
      setNewPagePath('')
      setNewPageStarter('about')
      router.push(`/builder?site=${encodeURIComponent(id)}&page=${encodeURIComponent(result.path)}`)
    } finally {
      setPageBusy(false)
    }
  }

  async function onDeletePage() {
    if (currentPath === '/' || pageBusy) return
    const id = siteIdRef.current
    if (!id) return
    setPageBusy(true)
    setNotice(null)
    try {
      const result = await deletePage({ siteId: id, path: currentPath })
      if (!result.ok) {
        setNotice({ tone: 'error', text: result.error })
        return
      }
      router.push(`/builder?site=${encodeURIComponent(id)}`)
    } finally {
      setPageBusy(false)
    }
  }

  function update(next: BuilderNode[]) {
    setNodeHistory((current) => ({
      past: [...current.past, current.present].slice(-MAX_HISTORY),
      present: next,
      future: []
    }))
    persist(next)
  }

  /** Keep the selected block if it still exists, otherwise fall back to the first. */
  function keepSelection(list: BuilderNode[]) {
    setSelectedId((id) => (id && list.some((n) => n.id === id) ? id : (list[0]?.id ?? null)))
  }

  /** Move the canvas back to the previously committed state (Ctrl/Cmd+Z). */
  function undo() {
    if (nodeHistory.past.length === 0) return
    const previous = nodeHistory.past[nodeHistory.past.length - 1]
    setNodeHistory({
      past: nodeHistory.past.slice(0, -1),
      present: previous,
      future: [nodeHistory.present, ...nodeHistory.future].slice(0, MAX_HISTORY)
    })
    keepSelection(previous)
    persist(previous)
    setAnnouncement('Undid the last change.')
  }

  /** Re-apply the most recently undone state (Ctrl/Cmd+Shift+Z). */
  function redo() {
    if (nodeHistory.future.length === 0) return
    const next = nodeHistory.future[0]
    setNodeHistory({
      past: [...nodeHistory.past, nodeHistory.present].slice(-MAX_HISTORY),
      present: next,
      future: nodeHistory.future.slice(1)
    })
    keepSelection(next)
    persist(next)
    setAnnouncement('Redid the change.')
  }

  function onKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (!(event.metaKey || event.ctrlKey) || event.key.toLowerCase() !== 'z') return
    const target = event.target as HTMLElement
    // Leave in-field text undo to the browser.
    if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable)
      return
    event.preventDefault()
    if (event.shiftKey) redo()
    else undo()
  }

  function addNode(type: NodeType) {
    const node = createNode(type)
    update([...nodes, node])
    setSelectedId(node.id)
    setAnnouncement(`Added ${type} block. It is now selected.`)
  }

  function onDragEnd(event: DragEndEvent) {
    const { active, over } = event
    if (!over) return
    const type = active.data?.current?.type as NodeType | undefined
    // A palette item dropped anywhere on the canvas appends a new block.
    if (type) {
      addNode(type)
      return
    }
    // Otherwise an existing block is being dragged to a new position.
    if (active.id === over.id) return
    const from = nodes.findIndex((n) => n.id === active.id)
    const to = nodes.findIndex((n) => n.id === over.id)
    if (from === -1 || to === -1) return
    update(arrayMove(nodes, from, to))
    setAnnouncement('Reordered blocks.')
  }

  function removeNode(id: string) {
    update(nodes.filter((n) => n.id !== id))
    if (selectedId === id) setSelectedId(null)
    if (editingId === id) setEditingId(null)
    setAnnouncement('Block removed.')
  }

  function setProps(id: string, patch: Partial<BuilderNodeProps>) {
    update(nodes.map((n) => (n.id === id ? { ...n, props: { ...n.props, ...patch } } : n)))
  }

  /** Reorder a block by one slot (the toolbar's up/down controls). */
  function moveNode(id: string, direction: -1 | 1) {
    const index = nodes.findIndex((n) => n.id === id)
    const target = index + direction
    if (index === -1 || target < 0 || target >= nodes.length) return
    const next = [...nodes]
    const [moved] = next.splice(index, 1)
    next.splice(target, 0, moved)
    update(next)
    setAnnouncement(`Moved ${getBlockSpec(moved.type).label} block.`)
  }

  /** Copy a block, drop the copy right below the original, and select it. */
  function duplicateNode(id: string) {
    const index = nodes.findIndex((n) => n.id === id)
    if (index === -1) return
    const copy = cloneNode(nodes[index])
    update([...nodes.slice(0, index + 1), copy, ...nodes.slice(index + 1)])
    setSelectedId(copy.id)
    setAnnouncement(`Duplicated ${getBlockSpec(copy.type).label} block.`)
  }

  /** Enter on-canvas editing for a block whose spec declares an inline field. */
  function startEdit(id: string) {
    setSelectedId(id)
    setEditingId(id)
  }

  function endEdit() {
    setEditingId(null)
  }

  async function onPublish() {
    const id = siteIdRef.current
    if (!id) {
      setNotice({ tone: 'error', text: 'Add a block first so the site can be saved.' })
      return
    }
    setNotice(null)
    setBusy(true)
    try {
      const saved = await saveNow(nodes)
      if (!saved) {
        setNotice({
          tone: 'error',
          text: saveErrorRef.current || 'Save failed before publishing.'
        })
        return
      }
      const result = await publishSite({ siteId: id })
      if (result.ok) {
        setIsPublished(true)
        setLiveSlug(result.slug)
        setHistory((prev) => [
          {
            id: `pending-${result.slug}`,
            version: (prev[0]?.version ?? 0) + 1,
            createdAt: new Date().toISOString()
          },
          ...prev
        ])
        setNotice({ tone: 'ok', text: 'Your site is live.' })
      } else {
        setNotice({ tone: 'error', text: result.error })
      }
    } finally {
      setBusy(false)
    }
  }

  async function onUnpublish() {
    const id = siteIdRef.current
    if (!id) return
    setNotice(null)
    setBusy(true)
    try {
      const result = await unpublishSite({ siteId: id })
      if (result.ok) {
        setIsPublished(false)
        setNotice({ tone: 'ok', text: 'Your site is no longer public.' })
      } else {
        setNotice({ tone: 'error', text: result.error })
      }
    } finally {
      setBusy(false)
    }
  }

  async function onRestore(versionId: string) {
    const id = siteIdRef.current
    if (!id) return
    setNotice(null)
    setBusy(true)
    try {
      const result = await restoreVersion({ siteId: id, versionId })
      if (result.ok) {
        // A restore is a fresh starting point: drop both undo and redo stacks.
        setNodeHistory({ past: [], present: result.nodes, future: [] })
        setSelectedId(result.nodes[0]?.id ?? null)
        updatedAtRef.current = result.updatedAt
        setConflict(false)
        setStatus('saved')
        setNotice({ tone: 'ok', text: 'Restored to draft. Publish to make it live.' })
      } else {
        setNotice({ tone: 'error', text: result.error })
      }
    } finally {
      setBusy(false)
    }
  }

  const selected = nodes.find((n) => n.id === selectedId) ?? null

  return (
    <div className="space-y-6" onKeyDown={onKeyDown}>
      {/* Screen-reader announcements for canvas + save state changes. */}
      <p className="sr-only" role="status" aria-live="polite">
        {announcement}
      </p>

      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-strong">Builder</h1>
          <p className="mt-1 text-sm text-slate-400">
            Drag a block onto the canvas — or use its <span className="text-slate-300">+</span>{' '}
            button — then fine-tune it on the right.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <span
            role="status"
            aria-live="polite"
            className={clsx(
              'inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs',
              status === 'saved'
                ? 'border-emerald-400/20 bg-emerald-500/10 text-emerald-300'
                : status === 'error'
                  ? 'border-rose-400/20 bg-rose-500/10 text-rose-200'
                  : 'border-line/10 bg-surface/5 text-slate-400'
            )}
          >
            <span
              className={clsx(
                'h-1.5 w-1.5 rounded-full',
                status === 'saving'
                  ? 'animate-pulse bg-amber-400'
                  : status === 'saved'
                    ? 'bg-emerald-400'
                    : status === 'error'
                      ? 'bg-rose-400'
                      : 'bg-slate-500'
              )}
            />
            {status === 'saving'
              ? 'Saving…'
              : status === 'saved'
                ? 'All changes saved'
                : status === 'error'
                  ? saveError || 'Save failed'
                  : 'Autosave on'}
          </span>
          <div className="flex items-center gap-1 rounded-xl border border-line/10 bg-surface/[0.02] p-0.5">
            <button
              type="button"
              onClick={undo}
              disabled={nodeHistory.past.length === 0}
              aria-label="Undo last canvas change"
              title="Undo (Ctrl/Cmd+Z)"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-sm text-slate-200 transition hover:bg-surface/5 disabled:pointer-events-none disabled:opacity-40"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden="true">
                <path
                  d="M9 14 5 10l4-4"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M5 10h9a5 5 0 0 1 0 10h-1"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              Undo
            </button>
            <button
              type="button"
              onClick={redo}
              disabled={nodeHistory.future.length === 0}
              aria-label="Redo canvas change"
              title="Redo (Ctrl/Cmd+Shift+Z)"
              className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-sm text-slate-200 transition hover:bg-surface/5 disabled:pointer-events-none disabled:opacity-40"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden="true">
                <path
                  d="m15 14 4-4-4-4"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d="M19 10h-9a5 5 0 0 0 0 10h1"
                  stroke="currentColor"
                  strokeWidth="1.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
              Redo
            </button>
          </div>
          <button
            type="button"
            onClick={() => setPreviewOpen(true)}
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-line/15 px-3.5 text-sm text-slate-200 transition hover:border-line/25 hover:bg-surface/5"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden="true">
              <path
                d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6Z"
                stroke="currentColor"
                strokeWidth="1.6"
              />
              <circle cx="12" cy="12" r="2.5" stroke="currentColor" strokeWidth="1.6" />
            </svg>
            Preview
          </button>

          {isPublished && liveSlug && (
            <Link
              href={`/${liveSlug}`}
              target="_blank"
              className="inline-flex h-9 items-center gap-2 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-3.5 text-sm text-emerald-200 transition hover:bg-emerald-500/20"
            >
              View live
            </Link>
          )}

          <button
            type="button"
            onClick={onPublish}
            disabled={busy}
            className="inline-flex h-9 items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-500 px-4 text-sm font-medium text-white shadow-glow transition hover:from-indigo-400 hover:to-violet-400 disabled:pointer-events-none disabled:opacity-60"
          >
            {busy ? 'Working…' : isPublished ? 'Re-publish' : 'Publish'}
          </button>

          {isPublished && (
            <button
              type="button"
              onClick={onUnpublish}
              disabled={busy}
              className="inline-flex h-9 items-center rounded-xl border border-line/15 px-3.5 text-sm text-slate-300 transition hover:border-line/25 hover:bg-surface/5 disabled:pointer-events-none disabled:opacity-60"
            >
              Unpublish
            </button>
          )}
        </div>
      </div>

      {(notice || (isPublished && liveSlug)) && (
        <div className="flex flex-wrap items-center gap-3 text-sm">
          {notice && (
            <span
              className={clsx(
                'rounded-xl border px-3 py-2',
                notice.tone === 'ok'
                  ? 'border-emerald-400/25 bg-emerald-500/10 text-emerald-200'
                  : 'border-rose-400/25 bg-rose-500/10 text-rose-200'
              )}
            >
              {notice.text}
            </span>
          )}
          {isPublished && liveSlug && (
            <span className="text-slate-400">
              Live at{' '}
              <Link
                href={`/${liveSlug}`}
                target="_blank"
                className="text-indigo-300 hover:text-indigo-200"
              >
                /{liveSlug}
              </Link>
              {publishedAt && <> · last published {new Date(publishedAt).toLocaleString()}</>}
            </span>
          )}
        </div>
      )}

      {/* Autosave conflict: another tab/session saved this draft first. */}
      {conflict && (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-3 rounded-2xl border border-amber-400/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-100"
        >
          <span className="flex-1">
            This draft was changed in another tab or session, so your last edits were not saved.
          </span>
          <button
            type="button"
            onClick={() => void saveNow(nodes, { force: true })}
            className="inline-flex h-8 items-center rounded-lg bg-amber-400/90 px-3 text-xs font-medium text-ink-950 transition hover:bg-amber-300"
          >
            Keep my version
          </button>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex h-8 items-center rounded-lg border border-amber-300/40 px-3 text-xs text-amber-100 transition hover:bg-amber-500/20"
          >
            Load the newer version
          </button>
        </div>
      )}

      {/* Workspace */}
      <DndContext sensors={sensors} onDragEnd={onDragEnd}>
        <div className="grid gap-5 lg:grid-cols-[19rem_1fr] xl:grid-cols-[19rem_1fr_18rem] 2xl:grid-cols-[21rem_1fr_18rem]">
          <aside className="surface h-max space-y-6 p-4">
            <div>
              <h2 className="mb-3 text-xs font-semibold uppercase tracking-widest text-slate-500">
                Pages
              </h2>
              <ul className="space-y-1.5">
                {pagePaths.map((p) => {
                  const active = p === currentPath
                  return (
                    <li key={p} className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => void switchPage(p)}
                        disabled={pageBusy}
                        aria-current={active ? 'page' : undefined}
                        className={clsx(
                          'min-h-11 min-w-0 flex-1 truncate rounded-lg border px-3 py-2 text-left text-sm transition',
                          active
                            ? 'border-indigo-400/50 bg-indigo-500/10 text-slate-100'
                            : 'border-line/5 bg-surface/[0.02] text-slate-300 hover:border-line/20'
                        )}
                      >
                        {p === '/' ? 'Home (/)' : p}
                      </button>
                      {active && p !== '/' && (
                        <button
                          type="button"
                          onClick={() => void onDeletePage()}
                          disabled={pageBusy}
                          aria-label={`Delete page ${p}`}
                          title="Delete page"
                          className="grid h-11 w-11 place-items-center rounded-lg border border-line/10 text-slate-400 transition hover:border-rose-400/40 hover:text-rose-300 disabled:pointer-events-none disabled:opacity-40"
                        >
                          ×
                        </button>
                      )}
                    </li>
                  )
                })}
              </ul>
              <form
                onSubmit={(event) => {
                  event.preventDefault()
                  void onAddPage()
                }}
                className="mt-2 flex items-center gap-1.5"
              >
                <div className="grid min-w-0 flex-1 gap-2">
                  <label className="min-w-0 space-y-1">
                    <span className="block text-[10px] font-medium text-slate-400">Page path</span>
                    <input
                      value={newPagePath}
                      onChange={(event) => setNewPagePath(event.target.value)}
                      placeholder={PAGE_STARTER_PATHS[newPageStarter]}
                      aria-label="New page path"
                      className="field h-11 min-w-0 px-3 py-2 text-sm"
                    />
                  </label>
                  <label className="min-w-0 space-y-1">
                    <span className="block text-[10px] font-medium text-slate-400">Start from</span>
                    <select
                      value={newPageStarter}
                      onChange={(event) => {
                        const next = event.target.value as PageStarter
                        setNewPageStarter(next)
                        if (
                          !newPagePath ||
                          Object.values(PAGE_STARTER_PATHS).includes(newPagePath)
                        ) {
                          setNewPagePath('')
                        }
                      }}
                      aria-label="Page starter layout"
                      className="field h-11 min-w-0 px-3 py-2 text-sm"
                    >
                      <option value="about">About page</option>
                      <option value="services">Services page</option>
                      <option value="contact">Contact page</option>
                      <option value="portfolio">Portfolio page</option>
                      <option value="blank">Blank page</option>
                    </select>
                  </label>
                </div>
                <button
                  type="submit"
                  disabled={pageBusy}
                  className="h-11 shrink-0 rounded-lg bg-gradient-to-r from-indigo-500 to-violet-500 px-4 text-sm font-semibold text-white transition hover:from-indigo-400 hover:to-violet-400 disabled:pointer-events-none disabled:opacity-40"
                >
                  Create
                </button>
              </form>
            </div>
            <div id="block-library" className="scroll-mt-24 border-t border-line/5 pt-4">
              <h2 className="mb-3 text-xs font-semibold uppercase tracking-widest text-slate-500">
                Blocks
              </h2>
              <Palette allowedTypes={allowedTypes} onAdd={addNode} />
            </div>
            {currentPath === '/' && (
              <div className="border-t border-line/5 pt-4">
                <h2 className="mb-3 text-xs font-semibold uppercase tracking-widest text-slate-500">
                  History
                </h2>
                {history.length === 0 ? (
                  <p className="text-xs text-slate-500">Publish to create a restore point.</p>
                ) : (
                  <ul className="space-y-1.5">
                    {history.map((v) => (
                      <li
                        key={v.id}
                        className="flex items-center justify-between gap-2 rounded-lg border border-line/5 bg-surface/[0.02] px-2.5 py-2"
                      >
                        <span className="text-xs text-slate-300">
                          v{v.version}
                          <span className="ml-2 text-slate-500">
                            {new Date(v.createdAt).toLocaleDateString()}
                          </span>
                        </span>
                        <button
                          type="button"
                          onClick={() => onRestore(v.id)}
                          disabled={busy || v.id.startsWith('pending-')}
                          className="rounded-md px-2 py-1 text-[11px] text-indigo-300 transition hover:bg-surface/5 disabled:pointer-events-none disabled:opacity-40"
                        >
                          Restore
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </aside>

          <section className="surface p-4">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-widest text-slate-500">
              Canvas
            </h2>
            <BuilderCanvas
              nodes={nodes}
              selectedId={selectedId}
              editingId={editingId}
              onSelect={setSelectedId}
              onRemove={removeNode}
              onMove={moveNode}
              onDuplicate={duplicateNode}
              onStartEdit={startEdit}
              onEndEdit={endEdit}
              onInlineChange={setProps}
            />
          </section>

          <aside className="surface h-max p-4 xl:sticky xl:top-20">
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-widest text-slate-500">
              Properties
            </h2>
            <Inspector node={selected} onChange={setProps} />
          </aside>
        </div>
      </DndContext>

      {/* Preview overlay */}
      {previewOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/80 p-4 backdrop-blur-sm"
          onKeyDown={(event) => {
            if (event.key === 'Escape') setPreviewOpen(false)
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Site preview"
            className="surface w-full max-w-3xl overflow-hidden rounded-4xl p-2 shadow-glow"
          >
            <div className="flex items-center justify-between gap-3 px-3 py-2.5">
              <div className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-400/70" />
                <span className="h-2.5 w-2.5 rounded-full bg-amber-400/70" />
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/70" />
              </div>
              <div
                role="group"
                aria-label="Preview width"
                className="flex items-center gap-0.5 rounded-lg border border-line/10 bg-surface/[0.02] p-0.5"
              >
                {DEVICES.map((option) => (
                  <button
                    key={option}
                    type="button"
                    onClick={() => setDevice(option)}
                    aria-pressed={device === option}
                    className={clsx(
                      'inline-flex h-7 items-center rounded-md px-2.5 text-xs capitalize transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/60',
                      device === option
                        ? 'bg-surface/10 text-slate-100'
                        : 'text-slate-400 hover:text-slate-200'
                    )}
                  >
                    {option}
                  </button>
                ))}
              </div>
              <button
                type="button"
                autoFocus
                onClick={() => setPreviewOpen(false)}
                className="rounded-lg border border-line/10 px-2.5 py-1 text-xs text-slate-300 transition hover:bg-surface/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/60"
              >
                Close
              </button>
            </div>
            <div className="max-h-[70vh] overflow-auto rounded-2xl bg-ink-900/70 px-8 py-10">
              <div
                className="mx-auto transition-[max-width] duration-300"
                style={{ maxWidth: DEVICE_WIDTHS[device] }}
              >
                <Preview nodes={nodes} />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
