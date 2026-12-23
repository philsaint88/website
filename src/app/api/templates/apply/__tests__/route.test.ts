// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'

const mocks = vi.hoisted(() => ({
  getCurrentUser: vi.fn(),
  getUserActivePlan: vi.fn(),
  templateFindUnique: vi.fn(),
  siteCreate: vi.fn(),
  pageCreate: vi.fn(),
  transaction: vi.fn()
}))

vi.mock('@/lib/authz', () => ({ getCurrentUser: mocks.getCurrentUser }))
vi.mock('@/lib/billing', () => ({
  getUserActivePlan: mocks.getUserActivePlan,
  FREE_FEATURES: ['text', 'heading', 'button', 'image', 'list', 'divider', 'spacer']
}))
vi.mock('@/lib/prisma', () => ({
  prisma: {
    template: { findUnique: mocks.templateFindUnique },
    $transaction: mocks.transaction
  }
}))

import { POST } from '../route'

const user = { id: 'u1', email: 'u@example.com', name: 'U', role: 'CUSTOMER' as const }
const textNode = { id: 'n1', type: 'text', props: { content: 'Hi' } }
const heroNode = { id: 'n2', type: 'hero', props: { content: 'Hero' } }

function request(templateId: unknown) {
  const form = new FormData()
  if (templateId !== undefined) form.set('templateId', String(templateId))
  return new Request('http://localhost/api/templates/apply', { method: 'POST', body: form })
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.getCurrentUser.mockResolvedValue(user)
  mocks.getUserActivePlan.mockResolvedValue(null)
  mocks.transaction.mockImplementation(async (cb: (tx: unknown) => Promise<unknown>) =>
    cb({ site: { create: mocks.siteCreate }, page: { create: mocks.pageCreate } })
  )
  mocks.siteCreate.mockResolvedValue({ id: 's1' })
  mocks.pageCreate.mockResolvedValue({})
})

describe('POST /api/templates/apply', () => {
  it('redirects unauthenticated visitors to sign in', async () => {
    mocks.getCurrentUser.mockResolvedValue(null)
    const res = await POST(request('t1'))
    expect(res.headers.get('location')).toBe('http://localhost:3000/signin')
  })

  it('redirects back for invalid or unknown templates', async () => {
    expect((await POST(request(''))).headers.get('location')).toBe(
      'http://localhost:3000/templates'
    )
    mocks.templateFindUnique.mockResolvedValue(null)
    expect((await POST(request('missing'))).headers.get('location')).toBe(
      'http://localhost:3000/templates'
    )
  })

  it('blocks templates assigned to a higher plan', async () => {
    mocks.templateFindUnique.mockResolvedValue({
      id: 't1',
      name: 'Pro',
      data: [textNode],
      plans: [{ name: 'Pro' }, { name: 'Enterprise' }]
    })
    const res = await POST(request('t1'))
    expect(res.headers.get('location')).toBe('http://localhost:3000/templates?error=plan')
    expect(mocks.transaction).not.toHaveBeenCalled()
  })

  it('blocks templates that contain blocks outside the active plan', async () => {
    mocks.templateFindUnique.mockResolvedValue({
      id: 't1',
      name: 'Basic hero',
      data: [heroNode],
      plans: [{ name: 'Basic' }]
    })
    const res = await POST(request('t1'))
    expect(res.headers.get('location')).toBe('http://localhost:3000/templates?error=plan')
  })

  it('rejects invalid template data', async () => {
    mocks.templateFindUnique.mockResolvedValue({
      id: 't1',
      name: 'Broken',
      data: [{ id: 'n1', type: 'bogus' }],
      plans: [{ name: 'Basic' }]
    })
    const res = await POST(request('t1'))
    expect(res.headers.get('location')).toBe(
      'http://localhost:3000/templates?error=invalid-template'
    )
  })

  it('applies an allowed template and redirects to the builder', async () => {
    mocks.templateFindUnique.mockResolvedValue({
      id: 't1',
      name: 'Starter',
      data: [textNode],
      plans: [{ name: 'Basic' }]
    })
    const res = await POST(request('t1'))
    expect(res.headers.get('location')).toBe('http://localhost:3000/builder?site=s1')
    expect(mocks.siteCreate).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ ownerId: 'u1' }) })
    )
    expect(mocks.pageCreate).toHaveBeenCalledWith(
      expect.objectContaining({ data: expect.objectContaining({ siteId: 's1', path: '/' }) })
    )
  })
})
