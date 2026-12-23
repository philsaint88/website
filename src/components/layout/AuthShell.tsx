import type { ReactNode } from 'react'
import { Logo } from '@/components/brand/Logo'

const highlights = [
  'Drag-and-drop canvas with instant preview',
  'Templates and subscription tiers built in',
  'Secure auth, verification and email flows'
]

export function AuthShell({
  title,
  subtitle,
  children,
  footer
}: {
  title: string
  subtitle: string
  children: ReactNode
  footer?: ReactNode
}) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <aside className="relative hidden overflow-hidden border-r border-line/5 p-12 lg:flex lg:flex-col lg:justify-between">
        <div className="pointer-events-none absolute -left-24 top-10 h-96 w-96 animate-aurora rounded-full bg-indigo-500/20 blur-3xl" />
        <div className="pointer-events-none absolute bottom-0 right-0 h-80 w-80 rounded-full bg-fuchsia-500/10 blur-3xl" />
        <div className="relative">
          <Logo />
        </div>
        <div className="relative max-w-md">
          <h2 className="text-3xl font-semibold leading-tight tracking-tight text-strong">
            The fastest way from an idea to a <span className="gradient-text">live website</span>.
          </h2>
          <ul className="mt-8 space-y-3 text-sm text-slate-300">
            {highlights.map((h) => (
              <li key={h} className="flex items-center gap-3">
                <svg
                  viewBox="0 0 24 24"
                  className="h-4 w-4 text-indigo-300"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M5 12.5l4 4 10-10"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                {h}
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-slate-500">Trusted by 12,000+ makers worldwide.</p>
      </aside>

      <main className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm animate-fade-up">
          <div className="mb-8 lg:hidden">
            <Logo />
          </div>
          <h1 className="text-2xl font-semibold tracking-tight text-strong">{title}</h1>
          <p className="mt-2 text-sm text-slate-400">{subtitle}</p>
          <div className="mt-8">{children}</div>
          {footer && <div className="mt-6 text-sm text-slate-400">{footer}</div>}
        </div>
      </main>
    </div>
  )
}
