import Link from 'next/link'
import { Logo } from '@/components/brand/Logo'

const groups = [
  {
    title: 'Product',
    links: [
      { label: 'Builder', href: '/builder' },
      { label: 'Templates', href: '/templates' },
      { label: 'Dashboard', href: '/dashboard' },
      { label: 'Preview', href: '/preview' }
    ]
  },
  {
    title: 'Account',
    links: [
      { label: 'Sign in', href: '/signin' },
      { label: 'Get started', href: '/signup' },
      { label: 'Reset password', href: '/reset-password' }
    ]
  }
]

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-line/5">
      <div className="container grid gap-10 py-14 md:grid-cols-[1.4fr_1fr_1fr]">
        <div className="space-y-4">
          <Logo />
          <p className="max-w-xs text-sm leading-relaxed text-slate-400">
            Design, build and ship beautiful marketing sites with a drag-and-drop canvas built for
            speed.
          </p>
        </div>
        {groups.map((group) => (
          <div key={group.title} className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-widest text-slate-400">
              {group.title}
            </p>
            <ul className="space-y-2 text-sm">
              {group.links.map((link) => (
                <li key={link.href}>
                  <Link href={link.href} className="text-slate-400 transition hover:text-strong">
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-line/5 py-6">
        <p className="container text-xs text-slate-400">
          © {new Date().getFullYear()} Foundry. Crafted with Next.js, Prisma and Stripe.
        </p>
      </div>
    </footer>
  )
}
