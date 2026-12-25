'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import clsx from 'clsx'

const items = [
  { label: 'Overview', href: '/admin' },
  { label: 'Users', href: '/admin/users' },
  { label: 'Plans', href: '/admin/plans' },
  { label: 'Templates', href: '/admin/templates' },
  { label: 'Audit log', href: '/admin/audit' }
]

export function AdminNav() {
  const pathname = usePathname()
  return (
    <nav aria-label="Admin sections" className="flex flex-wrap items-center gap-1 text-sm">
      {items.map((item) => {
        const active = pathname === item.href
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={clsx(
              'rounded-lg px-3 py-1.5 transition',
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
