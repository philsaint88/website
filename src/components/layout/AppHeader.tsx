import { auth, signOut } from '@/auth'
import { getCurrentUser } from '@/lib/authz'
import { hasRole } from '@/lib/roles'
import { Button } from '@/components/ui/Button'
import { Logo } from '@/components/brand/Logo'
import { AppNav } from '@/components/layout/AppNav'
import { ThemeToggle } from '@/components/theme/ThemeToggle'
import { stopImpersonation } from '@/app/admin/impersonation-actions'

export async function AppHeader({ email }: { email?: string | null }) {
  const [session, user] = await Promise.all([auth(), getCurrentUser()])
  const isAdmin = user ? hasRole(user.role, 'ADMIN') : false
  const impersonatorId = session?.user?.impersonatorId

  return (
    <>
      {impersonatorId && (
        <div role="status" className="border-b border-amber-400/30 bg-amber-500/10">
          <div className="container flex flex-wrap items-center justify-between gap-3 py-2 text-xs text-amber-100">
            <span>
              Support impersonation active — you are viewing as{' '}
              <span className="font-medium">{email ?? 'this user'}</span>.
            </span>
            <form action={stopImpersonation}>
              <button
                type="submit"
                className="rounded-md border border-amber-300/40 px-2.5 py-1 text-xs text-amber-100 transition hover:bg-amber-500/20"
              >
                Stop impersonating
              </button>
            </form>
          </div>
        </div>
      )}
      <header className="sticky top-0 z-40 border-b border-line/5 bg-ink-950/70 backdrop-blur-xl">
        <div className="container flex h-16 items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <Logo href="/dashboard" />
            <AppNav isAdmin={isAdmin} />
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            {email && (
              <span className="hidden max-w-[16rem] truncate text-sm text-slate-400 md:inline">
                {email}
              </span>
            )}
            <form
              action={async () => {
                'use server'
                await signOut({ redirectTo: '/' })
              }}
            >
              <Button type="submit" variant="outline" size="sm">
                Sign out
              </Button>
            </form>
          </div>
        </div>
      </header>
    </>
  )
}
