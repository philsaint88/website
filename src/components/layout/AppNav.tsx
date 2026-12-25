'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import clsx from 'clsx'

const baseItems = [
  { label: 'Dashboard', href: '/dashboard' },
  { label: 'Builder', href: '/builder' },
  { label: 'Templates', href: '/templates' },
  { label: 'Account', href: '/account' }
]

export function AppNav({ isAdmin = false }: { isAdmin?: boolean }) {
  const pathname = usePathname()
  const items = isAdmin ? [...baseItems, { label: 'Admin', href: '/admin' }] : baseItems
  return (
    <nav className="hidden items-center gap-1 text-sm sm:flex">
      {items.map((item) => {
        const active = pathname === item.href || pathname.startsWith(`${item.href}/`)
        return (
          <Link
            key={item.href}
            href={item.href}
            className={clsx(
              'rounded-lg px-3 py-2 transition',
              active
                ? 'bg-surface/10 text-strong'
                : 'text-slate-400 hover:bg-surface/5 hover:text-strong'
            )}
          >
            {item.label}
          </Link>
        )
      })}
    </nav>
  )
}
