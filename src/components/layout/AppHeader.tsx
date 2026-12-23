import { signOut } from '@/auth'
import { Button } from '@/components/ui/Button'
import { Logo } from '@/components/brand/Logo'
import { AppNav } from '@/components/layout/AppNav'
import { ThemeToggle } from '@/components/theme/ThemeToggle'

export function AppHeader({ email }: { email?: string | null }) {
  return (
    <header className="sticky top-0 z-40 border-b border-line/5 bg-ink-950/70 backdrop-blur-xl">
      <div className="container flex h-16 items-center justify-between gap-4">
        <div className="flex items-center gap-6">
          <Logo href="/dashboard" />
          <AppNav />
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
  )
}
