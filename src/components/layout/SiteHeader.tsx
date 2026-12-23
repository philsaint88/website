import Link from 'next/link'
import { ButtonLink } from '@/components/ui/Button'
import { Logo } from '@/components/brand/Logo'
import { ThemeToggle } from '@/components/theme/ThemeToggle'

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line/5 bg-ink-950/70 backdrop-blur-xl">
      <div className="container flex h-16 items-center justify-between">
        <Logo />
        <nav className="hidden items-center gap-8 text-sm text-slate-400 md:flex">
          <Link href="/#features" className="transition hover:text-strong">
            Features
          </Link>
          <Link href="/templates" className="transition hover:text-strong">
            Templates
          </Link>
          <Link href="/#pricing" className="transition hover:text-strong">
            Pricing
          </Link>
        </nav>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <ButtonLink href="/signin" variant="ghost" size="sm">
            Sign in
          </ButtonLink>
          <ButtonLink href="/signup" variant="primary" size="sm">
            Get started
          </ButtonLink>
        </div>
      </div>
    </header>
  )
}
