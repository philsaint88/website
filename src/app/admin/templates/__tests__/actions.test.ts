// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'

const mocks = vi.hoisted(() => ({
  getAdminActor: vi.fn(),
  templateCreate: vi.fn(),
  templateFindUnique: vi.fn(),
  templateUpdate: vi.fn(),
  templateDeleteMany: vi.fn(),
  planFindMany: vi.fn(),
  logAudit: vi.fn(),
  revalidatePath: vi.fn(),
  redirect: vi.fn((url: string) => {
    throw Object.assign(new Error('redirect'), { digest: `NEXT_REDIRECT;${url}` })
  })
}))

vi.mock('@/lib/admin', () => ({ getAdminActor: mocks.getAdminActor }))
vi.mock('@/lib/audit', () => ({ logAudit: mocks.logAudit }))
vi.mock('next/cache', () => ({ revalidatePath: mocks.revalidatePath }))
vi.mock('next/navigation', () => ({ redirect: mocks.redirect }))
vi.mock('@/lib/prisma', () => ({
  prisma: {
    template: {
      create: mocks.templateCreate,
      findUnique: mocks.templateFindUnique,
      update: mocks.templateUpdate,
      deleteMany: mocks.templateDeleteMany
    },
    subscriptionPlan: { findMany: mocks.planFindMany }
  }
}))

import { createTemplate, updateTemplate, deleteTemplate } from '../actions'

const admin = { id: 'a1', email: 'a@example.com', name: 'A', role: 'ADMIN' as const }
const validNodes = JSON.stringify([{ id: 'n1', type: 'text', props: { content: 'Hi' } }])

function form(fields: Record<string, string>, plans: string[] = []) {
  const fd = new FormData()
  for (const [key, value] of Object.entries(fields)) fd.set(key, value)
  for (const plan of plans) fd.append('plans', plan)
  return fd
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.getAdminActor.mockResolvedValue(admin)
  mocks.templateCreate.mockResolvedValue({ id: 't1' })
  mocks.templateFindUnique.mockResolvedValue({ id: 't1' })
  mocks.templateUpdate.mockResolvedValue({})
  mocks.templateDeleteMany.mockResolvedValue({ count: 1 })
  mocks.planFindMany.mockImplementation(async ({ where }: { where?: { id?: { in?: string[] } } }) =>
    [{ id: 'plan_basic' }, { id: 'plan_pro' }].filter((plan) =>
      Boolean(where?.id?.in?.includes(plan.id))
    )
  )
  mocks.logAudit.mockResolvedValue(undefined)
})

describe('createTemplate', () => {
  it('requires admin and valid fields', async () => {
    mocks.getAdminActor.mockResolvedValue(null)
    await expect(createTemplate(form({ name: 'X', category: 'Y' }))).rejects.toMatchObject({
      digest: 'NEXT_REDIRECT;/dashboard'
    })
    mocks.getAdminActor.mockResolvedValue(admin)
    await expect(createTemplate(form({ name: '', category: 'Y' }))).rejects.toMatchObject({
      digest: 'NEXT_REDIRECT;/admin/templates?error=invalid'
    })
  })

  it('creates with only valid plan ids and audits it', async () => {
    await expect(
      createTemplate(form({ name: 'Starter', category: 'Landing' }, ['plan_basic', 'bogus']))
    ).rejects.toMatchObject({ digest: 'NEXT_REDIRECT;/admin/templates?saved=1' })
    expect(mocks.templateCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          name: 'Starter',
          plans: { connect: [{ id: 'plan_basic' }] }
        })
      })
    )
    expect(mocks.logAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'template.create' })
    )
  })

  it('reports duplicate names', async () => {
    mocks.templateCreate.mockRejectedValue(new Error('unique'))
    await expect(createTemplate(form({ name: 'Dup', category: 'X' }))).rejects.toMatchObject({
      digest: 'NEXT_REDIRECT;/admin/templates?error=exists'
    })
  })
})

describe('updateTemplate', () => {
  it('rejects invalid JSON and block data', async () => {
    await expect(
      updateTemplate(form({ templateId: 't1', name: 'T', category: 'C', data: 'not json' }))
    ).rejects.toMatchObject({ digest: 'NEXT_REDIRECT;/admin/templates?error=invalid' })

    await expect(
      updateTemplate(
        form({
          templateId: 't1',
          name: 'T',
          category: 'C',
          data: JSON.stringify([{ id: 'n1', type: 'bogus', props: {} }])
        })
      )
    ).rejects.toMatchObject({ digest: 'NEXT_REDIRECT;/admin/templates?error=invalid' })
  })

  it('rejects unknown templates', async () => {
    mocks.templateFindUnique.mockResolvedValue(null)
    await expect(
      updateTemplate(form({ templateId: 'missing', name: 'T', category: 'C', data: validNodes }))
    ).rejects.toMatchObject({ digest: 'NEXT_REDIRECT;/admin/templates?error=invalid' })
  })

  it('saves valid template data with plans and audits it', async () => {
    await expect(
      updateTemplate(
        form({ templateId: 't1', name: 'Updated', category: 'Pro', data: validNodes }, ['plan_pro'])
      )
    ).rejects.toMatchObject({ digest: 'NEXT_REDIRECT;/admin/templates?saved=1' })
    expect(mocks.templateUpdate).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { id: 't1' },
        data: expect.objectContaining({
          name: 'Updated',
          plans: { set: [{ id: 'plan_pro' }] }
        })
      })
    )
    expect(mocks.logAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'template.update', targetId: 't1' })
    )
  })

  it('reports save failures', async () => {
    mocks.templateUpdate.mockRejectedValue(new Error('db down'))
    await expect(
      updateTemplate(form({ templateId: 't1', name: 'T', category: 'C', data: validNodes }))
    ).rejects.toMatchObject({ digest: 'NEXT_REDIRECT;/admin/templates?error=save' })
  })
})

describe('deleteTemplate', () => {
  it('rejects missing ids and deletes existing templates', async () => {
    await expect(deleteTemplate(form({}))).rejects.toMatchObject({
      digest: 'NEXT_REDIRECT;/admin/templates?error=invalid'
    })
    await expect(deleteTemplate(form({ templateId: 't1' }))).rejects.toMatchObject({
      digest: 'NEXT_REDIRECT;/admin/templates?saved=1'
    })
    expect(mocks.templateDeleteMany).toHaveBeenCalledWith({ where: { id: 't1' } })
    expect(mocks.logAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'template.delete', targetId: 't1' })
    )
  })

  it('does not audit when nothing was deleted', async () => {
    mocks.templateDeleteMany.mockResolvedValue({ count: 0 })
    await expect(deleteTemplate(form({ templateId: 'missing' }))).rejects.toMatchObject({
      digest: 'NEXT_REDIRECT;/admin/templates?saved=1'
    })
    expect(mocks.logAudit).not.toHaveBeenCalled()
  })
})
