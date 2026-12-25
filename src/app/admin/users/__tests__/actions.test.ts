// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from 'vitest'

const mocks = vi.hoisted(() => {
  class AuthError extends Error {}
  return {
    AuthError,
    getAdminActor: vi.fn(),
    auth: vi.fn(),
    signIn: vi.fn(),
    userFindUnique: vi.fn(),
    userCount: vi.fn(),
    userUpdate: vi.fn(),
    tokenCreate: vi.fn(),
    tokenDeleteMany: vi.fn(),
    logAudit: vi.fn(),
    redirect: vi.fn((url: string) => {
      throw Object.assign(new Error('redirect'), { digest: `NEXT_REDIRECT;${url}` })
    })
  }
})

vi.mock('@/lib/admin', () => ({ getAdminActor: mocks.getAdminActor }))
vi.mock('@/auth', () => ({ auth: mocks.auth, signIn: mocks.signIn }))
vi.mock('next-auth', () => ({ AuthError: mocks.AuthError }))
vi.mock('@/lib/audit', () => ({ logAudit: mocks.logAudit }))
vi.mock('@/lib/prisma', () => ({
  prisma: {
    user: {
      findUnique: mocks.userFindUnique,
      count: mocks.userCount,
      update: mocks.userUpdate
    },
    impersonationToken: { create: mocks.tokenCreate, deleteMany: mocks.tokenDeleteMany }
  }
}))
vi.mock('next/navigation', () => ({ redirect: mocks.redirect }))

import { updateUserRole } from '../actions'
import { startImpersonation, stopImpersonation } from '../../impersonation-actions'

const superadmin = {
  id: 'sa1',
  email: 'sa@example.com',
  name: 'SA',
  role: 'SUPERADMIN' as const
}
const admin = { id: 'a1', email: 'a@example.com', name: 'A', role: 'ADMIN' as const }

function form(fields: Record<string, string>) {
  const fd = new FormData()
  for (const [key, value] of Object.entries(fields)) fd.set(key, value)
  return fd
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.getAdminActor.mockResolvedValue(superadmin)
  mocks.userFindUnique.mockResolvedValue({ id: 'u1', role: 'CUSTOMER', email: 'u@example.com' })
  mocks.userCount.mockResolvedValue(2)
  mocks.userUpdate.mockResolvedValue({})
  mocks.tokenCreate.mockResolvedValue({})
  mocks.tokenDeleteMany.mockResolvedValue({ count: 0 })
  mocks.logAudit.mockResolvedValue(undefined)
  mocks.signIn.mockResolvedValue(undefined)
})

describe('updateUserRole', () => {
  it('rejects non-admin callers and non-superadmins', async () => {
    mocks.getAdminActor.mockResolvedValue(null)
    await expect(updateUserRole(form({ userId: 'u1', role: 'ADMIN' }))).rejects.toMatchObject({
      digest: 'NEXT_REDIRECT;/dashboard'
    })
    mocks.getAdminActor.mockResolvedValue(admin)
    await expect(updateUserRole(form({ userId: 'u1', role: 'ADMIN' }))).rejects.toMatchObject({
      digest: 'NEXT_REDIRECT;/admin/users?error=forbidden'
    })
  })

  it('validates role, target and self-change', async () => {
    await expect(updateUserRole(form({ userId: 'u1', role: 'WIZARD' }))).rejects.toMatchObject({
      digest: 'NEXT_REDIRECT;/admin/users?error=invalid'
    })
    await expect(updateUserRole(form({ userId: 'sa1', role: 'ADMIN' }))).rejects.toMatchObject({
      digest: 'NEXT_REDIRECT;/admin/users?error=self'
    })
    mocks.userFindUnique.mockResolvedValue(null)
    await expect(updateUserRole(form({ userId: 'ghost', role: 'ADMIN' }))).rejects.toMatchObject({
      digest: 'NEXT_REDIRECT;/admin/users?error=invalid'
    })
  })

  it('blocks demoting the last superadmin', async () => {
    mocks.userFindUnique.mockResolvedValue({ id: 'u1', role: 'SUPERADMIN' })
    mocks.userCount.mockResolvedValue(1)
    await expect(updateUserRole(form({ userId: 'u1', role: 'ADMIN' }))).rejects.toMatchObject({
      digest: 'NEXT_REDIRECT;/admin/users?error=last-superadmin'
    })
    expect(mocks.userUpdate).not.toHaveBeenCalled()
  })

  it('updates the role and records an audit entry', async () => {
    await expect(updateUserRole(form({ userId: 'u1', role: 'ADMIN' }))).rejects.toMatchObject({
      digest: 'NEXT_REDIRECT;/admin/users?saved=1'
    })
    expect(mocks.userUpdate).toHaveBeenCalledWith({
      where: { id: 'u1' },
      data: { role: 'ADMIN' }
    })
    expect(mocks.logAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'user.role_update', targetId: 'u1' })
    )
  })
})

describe('startImpersonation', () => {
  it('requires an admin and blocks self / invalid targets', async () => {
    mocks.getAdminActor.mockResolvedValue(null)
    await expect(startImpersonation(form({ userId: 'u1' }))).rejects.toMatchObject({
      digest: 'NEXT_REDIRECT;/dashboard'
    })
    mocks.getAdminActor.mockResolvedValue(superadmin)
    await expect(startImpersonation(form({ userId: 'sa1' }))).rejects.toMatchObject({
      digest: 'NEXT_REDIRECT;/admin/users?error=impersonate'
    })
    mocks.userFindUnique.mockResolvedValue(null)
    await expect(startImpersonation(form({ userId: 'ghost' }))).rejects.toMatchObject({
      digest: 'NEXT_REDIRECT;/admin/users?error=impersonate'
    })
  })

  it('prevents an admin from impersonating a superadmin', async () => {
    mocks.getAdminActor.mockResolvedValue(admin)
    mocks.userFindUnique.mockResolvedValue({
      id: 'u1',
      role: 'SUPERADMIN',
      email: 'sa@example.com'
    })
    await expect(startImpersonation(form({ userId: 'u1' }))).rejects.toMatchObject({
      digest: 'NEXT_REDIRECT;/admin/users?error=impersonate'
    })
  })

  it('creates a one-time token, audits it and signs in as the target', async () => {
    await startImpersonation(form({ userId: 'u1' }))
    expect(mocks.tokenDeleteMany).toHaveBeenCalled()
    expect(mocks.tokenCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ adminId: 'sa1', userId: 'u1' })
      })
    )
    expect(mocks.logAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'user.impersonate.start', targetId: 'u1' })
    )
    expect(mocks.signIn).toHaveBeenCalledWith(
      'impersonate',
      expect.objectContaining({ redirectTo: '/dashboard' })
    )
  })

  it('redirects with an error when the impersonation sign-in fails', async () => {
    mocks.signIn.mockRejectedValue(new mocks.AuthError('failed'))
    await expect(startImpersonation(form({ userId: 'u1' }))).rejects.toMatchObject({
      digest: 'NEXT_REDIRECT;/admin/users?error=impersonate'
    })
  })
})

describe('stopImpersonation', () => {
  it('does nothing when not impersonating', async () => {
    mocks.auth.mockResolvedValue({ user: { id: 'u1' } })
    await stopImpersonation()
    expect(mocks.tokenCreate).not.toHaveBeenCalled()
    expect(mocks.signIn).not.toHaveBeenCalled()
  })

  it('restores the admin session and audits the stop', async () => {
    mocks.auth.mockResolvedValue({ user: { id: 'u1', impersonatorId: 'sa1' } })
    await stopImpersonation()
    expect(mocks.tokenCreate).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ adminId: 'sa1', userId: 'sa1' })
      })
    )
    expect(mocks.logAudit).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'user.impersonate.stop', actorId: 'sa1', targetId: 'u1' })
    )
    expect(mocks.signIn).toHaveBeenCalledWith(
      'impersonate',
      expect.objectContaining({ redirectTo: '/admin/users' })
    )
  })
})
