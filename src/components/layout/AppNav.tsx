'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import clsx from 'clsx'

const items = [
  { label: 'Dashboard', href: '/dashboard' },
  { label: 'Builder', href: '/builder' },
  { label: 'Templates', href: '/templates' }
]

export function AppNav() {
  const pathname = usePathname()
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
              active ? 'bg-white/10 text-white' : 'text-slate-400 hover:bg-white/5 hover:text-white'
            )}
          >
            {item.label}
          </Link>
        )
      })}
    </nav>
  )
}
