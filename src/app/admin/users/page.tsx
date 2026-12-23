import type { Metadata } from 'next'
import { prisma } from '@/lib/prisma'
import { getAdminUser } from '@/lib/admin'
import { isAppRole } from '@/lib/roles'
import { Button } from '@/components/ui/Button'
import { updateUserRole } from './actions'
import { startImpersonation } from '../impersonation-actions'

export const metadata: Metadata = {
  title: 'Admin · Users',
  robots: { index: false, follow: false }
}

const ERRORS: Record<string, string> = {
  forbidden: 'Only a superadmin can change roles.',
  invalid: 'That user or role is invalid.',
  self: 'You cannot change your own role.',
  'last-superadmin': 'The last superadmin cannot be demoted.',
  impersonate: 'Could not start impersonation for that account.'
}

const ROLES = ['CUSTOMER', 'ADMIN', 'SUPERADMIN'] as const

export default async function AdminUsersPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string; saved?: string }>
}) {
  const actor = await getAdminUser()
  const query = await searchParams
  const users = await prisma.user.findMany({
    orderBy: { createdAt: 'desc' },
    take: 100,
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      emailVerified: true,
      createdAt: true,
      subscription: { select: { plan: { select: { name: true } } } },
      _count: { select: { sites: true } }
    }
  })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-strong">Users</h1>
        <p className="mt-1 text-sm text-slate-400">
          Change roles (superadmin only) and start audited support sessions.
        </p>
      </div>

      {query.saved && (
        <p
          role="status"
          className="rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3.5 py-2.5 text-sm text-emerald-200"
        >
          Role updated.
        </p>
      )}
      {query.error && (
        <p
          role="alert"
          className="rounded-xl border border-rose-400/25 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200"
        >
          {ERRORS[query.error] ?? 'Something went wrong.'}
        </p>
      )}

      <div className="surface overflow-x-auto">
        <table className="w-full min-w-[48rem] text-left text-sm">
          <thead className="border-b border-line/10 text-xs uppercase tracking-widest text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium">User</th>
              <th className="px-4 py-3 font-medium">Plan</th>
              <th className="px-4 py-3 font-medium">Sites</th>
              <th className="px-4 py-3 font-medium">Role</th>
              <th className="px-4 py-3 font-medium">Support</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line/5">
            {users.map((user) => {
              const role = isAppRole(user.role) ? user.role : 'CUSTOMER'
              const canImpersonate =
                user.id !== actor.id && (role !== 'SUPERADMIN' || actor.role === 'SUPERADMIN')
              return (
                <tr key={user.id}>
                  <td className="px-4 py-3">
                    <p className="text-slate-100">{user.email}</p>
                    <p className="text-xs text-slate-500">
                      {user.name || '—'} · {user.emailVerified ? 'verified' : 'unverified'} ·{' '}
                      {new Date(user.createdAt).toLocaleDateString()}
                    </p>
                  </td>
                  <td className="px-4 py-3 text-slate-300">
                    {user.subscription?.plan.name ?? 'Basic'}
                  </td>
                  <td className="px-4 py-3 text-slate-300">{user._count.sites}</td>
                  <td className="px-4 py-3">
                    {actor.role === 'SUPERADMIN' && user.id !== actor.id ? (
                      <form action={updateUserRole} className="flex items-center gap-2">
                        <input type="hidden" name="userId" value={user.id} />
                        <select
                          name="role"
                          defaultValue={role}
                          aria-label={`Role for ${user.email}`}
                          className="field h-8 w-32 px-2 py-1 text-xs"
                        >
                          {ROLES.map((option) => (
                            <option key={option} value={option}>
                              {option}
                            </option>
                          ))}
                        </select>
                        <Button type="submit" size="sm">
                          Save
                        </Button>
                      </form>
                    ) : (
                      <span className="rounded-md bg-surface/5 px-2 py-1 text-xs text-slate-300">
                        {role}
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    {canImpersonate ? (
                      <form action={startImpersonation}>
                        <input type="hidden" name="userId" value={user.id} />
                        <button
                          type="submit"
                          className="rounded-lg border border-line/15 px-3 py-1.5 text-xs text-slate-200 transition hover:border-amber-300/40 hover:text-amber-200"
                        >
                          Impersonate
                        </button>
                      </form>
                    ) : (
                      <span className="text-xs text-slate-500">—</span>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
