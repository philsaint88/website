import type { Metadata } from 'next'
import { SiteHeader } from '@/components/layout/SiteHeader'
import { SiteFooter } from '@/components/layout/SiteFooter'
import { ButtonLink } from '@/components/ui/Button'
import { siteConfig, siteUrl } from '@/lib/site'

export const metadata: Metadata = {
  alternates: { canonical: '/' },
  openGraph: { url: '/' }
}

const structuredData = {
  '@context': 'https://schema.org',
  '@type': 'SoftwareApplication',
  name: siteConfig.name,
  applicationCategory: 'DesignApplication',
  operatingSystem: 'Web',
  description: siteConfig.description,
  url: siteUrl(),
  offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' }
}

const stats = [
  { value: '12k+', label: 'Sites shipped' },
  { value: '3 min', label: 'Idea to live' },
  { value: '99.9%', label: 'Uptime' }
]

const features = [
  {
    icon: 'M4 6h16M4 12h10M4 18h7',
    title: 'Drag-and-drop canvas',
    body: 'Compose pages from text, buttons and media with a live preview that updates as you build.'
  },
  {
    icon: 'M12 3l7 4v5c0 4-3 7-7 9-4-2-7-5-7-9V7l7-4Z',
    title: 'Secure by default',
    body: 'Credential auth with email verification, JWT sessions and route-level guards out of the box.'
  },
  {
    icon: 'M3 7h18M3 12h18M3 17h12',
    title: 'Templates & plans',
    body: 'Start from curated templates and gate advanced blocks behind subscription tiers.'
  },
  {
    icon: 'M4 5h16v10H4zM8 19h8',
    title: 'One-click publishing',
    body: 'Publish private previews instantly and push to production when your design is ready.'
  }
]

const steps = [
  { n: '01', title: 'Create your account', body: 'Sign up and verify your email in seconds.' },
  { n: '02', title: 'Pick a template', body: 'Start from a curated, responsive layout.' },
  { n: '03', title: 'Build & publish', body: 'Craft with drag-and-drop, then go live.' }
]

const plans = [
  {
    name: 'Basic',
    price: '$0',
    blurb: 'For trying things out',
    features: ['1 site', 'Text & button blocks', 'Preview publishing'],
    cta: 'Start free',
    href: '/signup',
    featured: false
  },
  {
    name: 'Pro',
    price: '$29',
    blurb: 'For makers shipping weekly',
    features: ['Unlimited sites', 'All block types', 'Templates library', 'Custom domain'],
    cta: 'Go Pro',
    href: '/signup',
    featured: true
  },
  {
    name: 'Enterprise',
    price: '$99',
    blurb: 'For teams at scale',
    features: ['Everything in Pro', 'SSO & audit logs', 'Priority support', 'Team seats'],
    cta: 'Contact sales',
    href: '/signup',
    featured: false
  }
]

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-col">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <SiteHeader />

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden">
          <div className="pointer-events-none absolute inset-0 grid-lines opacity-[0.5] [mask-image:radial-gradient(60%_50%_at_50%_0%,#000,transparent)]" />
          <div className="pointer-events-none absolute -top-40 left-1/2 h-[36rem] w-[36rem] -translate-x-1/2 animate-aurora rounded-full bg-indigo-500/20 blur-3xl" />
          <div className="container relative grid gap-14 py-20 lg:grid-cols-[1.05fr_1fr] lg:items-center lg:py-28">
            <div className="animate-fade-up">
              <span className="glass inline-flex items-center gap-2 rounded-full px-3 py-1 text-xs text-slate-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                New — instant templates library
              </span>
              <h1 className="mt-6 text-4xl font-semibold leading-[1.05] tracking-tight text-strong sm:text-5xl lg:text-6xl">
                Ship a stunning
                <span className="gradient-text"> website</span> before lunch.
              </h1>
              <p className="mt-6 max-w-xl text-lg leading-relaxed text-slate-400">
                Foundry is the drag-and-drop builder for founders and makers. Design responsive
                pages, manage subscriptions and publish in a single flow — no code required.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-3">
                <ButtonLink href="/signup" size="lg">
                  Start building free
                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden="true">
                    <path
                      d="M5 12h14M13 6l6 6-6 6"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </ButtonLink>
                <ButtonLink href="/templates" variant="outline" size="lg">
                  Browse templates
                </ButtonLink>
              </div>
              <dl className="mt-12 grid max-w-lg grid-cols-3 gap-6">
                {stats.map((s) => (
                  <div key={s.label}>
                    <dt className="text-2xl font-semibold text-strong">{s.value}</dt>
                    <dd className="mt-1 text-xs uppercase tracking-widest text-slate-400">
                      {s.label}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>

            {/* Product mock */}
            <div className="animate-fade-up [animation-delay:120ms]">
              <div className="surface overflow-hidden rounded-4xl p-2 shadow-glow">
                <div className="flex items-center gap-1.5 px-3 py-2.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-400/70" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400/70" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/70" />
                  <span className="ml-3 rounded-md bg-surface/5 px-2 py-0.5 text-[11px] text-slate-400">
                    foundry.app/builder
                  </span>
                </div>
                <div className="grid grid-cols-[7rem_1fr] gap-2 rounded-2xl bg-ink-900/70 p-3">
                  <div className="space-y-2">
                    {['Text', 'Button', 'Image'].map((item) => (
                      <div
                        key={item}
                        className="flex items-center gap-2 rounded-lg border border-line/10 bg-surface/5 px-2.5 py-2 text-xs text-slate-300"
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-indigo-400" />
                        {item}
                      </div>
                    ))}
                  </div>
                  <div className="space-y-3 rounded-xl border border-dashed border-line/10 bg-surface/[0.02] p-4">
                    <div className="h-3 w-2/3 rounded-full bg-gradient-to-r from-indigo-400/70 to-fuchsia-400/40" />
                    <div className="h-2 w-full rounded-full bg-surface/10" />
                    <div className="h-2 w-5/6 rounded-full bg-surface/10" />
                    <div className="mt-4 inline-flex rounded-lg bg-gradient-to-r from-indigo-500 to-violet-500 px-3 py-1.5 text-[11px] font-medium text-white">
                      Get started
                    </div>
                  </div>
                </div>
              </div>
              <div className="mt-4 flex justify-center gap-6 text-[11px] uppercase tracking-widest text-slate-400">
                <span>Responsive</span>
                <span>·</span>
                <span>No code</span>
                <span>·</span>
                <span>Instant preview</span>
              </div>
            </div>
          </div>
        </section>

        {/* Features */}
        <section id="features" className="container scroll-mt-24 py-20">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-indigo-300">
              Why Foundry
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-strong sm:text-4xl">
              Everything you need to launch, nothing you don&apos;t.
            </h2>
          </div>
          <div className="mt-12 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((f) => (
              <div
                key={f.title}
                className="surface group p-6 transition duration-300 hover:-translate-y-1 hover:border-line/20"
              >
                <span className="grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-indigo-500/20 to-fuchsia-500/20 text-indigo-300 ring-1 ring-inset ring-line/10">
                  <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" aria-hidden="true">
                    <path
                      d={f.icon}
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
                <h3 className="mt-5 font-medium text-strong">{f.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{f.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Steps */}
        <section className="container py-8">
          <div className="surface grid gap-8 p-8 sm:grid-cols-3 sm:p-10">
            {steps.map((s) => (
              <div key={s.n}>
                <span className="text-sm font-semibold text-indigo-300">{s.n}</span>
                <h3 className="mt-3 text-lg font-medium text-strong">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{s.body}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="container scroll-mt-24 py-20">
          <div className="mx-auto max-w-2xl text-center">
            <p className="text-xs font-semibold uppercase tracking-widest text-indigo-300">
              Pricing
            </p>
            <h2 className="mt-3 text-3xl font-semibold tracking-tight text-strong sm:text-4xl">
              Simple plans that scale with you
            </h2>
            <p className="mt-4 text-slate-400">
              Start free. Upgrade when your ideas outgrow the basics.
            </p>
          </div>
          <div className="mt-12 grid gap-6 lg:grid-cols-3">
            {plans.map((p) => (
              <div
                key={p.name}
                className={
                  p.featured
                    ? 'relative rounded-3xl border border-indigo-400/40 bg-gradient-to-b from-indigo-500/10 to-transparent p-8 shadow-glow'
                    : 'surface p-8'
                }
              >
                {p.featured && (
                  <span className="absolute -top-3 left-8 rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 px-3 py-1 text-[11px] font-medium text-white">
                    Most popular
                  </span>
                )}
                <h3 className="font-medium text-strong">{p.name}</h3>
                <p className="mt-1 text-sm text-slate-400">{p.blurb}</p>
                <p className="mt-6 flex items-baseline gap-1">
                  <span className="text-4xl font-semibold tracking-tight text-strong">
                    {p.price}
                  </span>
                  <span className="text-sm text-slate-400">/mo</span>
                </p>
                <ul className="mt-6 space-y-3 text-sm text-slate-300">
                  {p.features.map((f) => (
                    <li key={f} className="flex items-center gap-2.5">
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
                      {f}
                    </li>
                  ))}
                </ul>
                <ButtonLink
                  href={p.href}
                  variant={p.featured ? 'primary' : 'outline'}
                  className="mt-8 w-full"
                >
                  {p.cta}
                </ButtonLink>
              </div>
            ))}
          </div>
        </section>

        {/* CTA */}
        <section className="container pb-4">
          <div className="relative overflow-hidden rounded-4xl border border-line/10 bg-gradient-to-br from-indigo-500/15 via-violet-500/10 to-fuchsia-500/15 px-8 py-16 text-center">
            <div className="pointer-events-none absolute -top-24 left-1/2 h-72 w-72 -translate-x-1/2 rounded-full bg-indigo-500/30 blur-3xl" />
            <h2 className="relative text-3xl font-semibold tracking-tight text-strong sm:text-4xl">
              Your next website is three minutes away.
            </h2>
            <p className="relative mx-auto mt-4 max-w-xl text-slate-300">
              Join thousands of makers building faster with Foundry.
            </p>
            <div className="relative mt-8 flex flex-wrap justify-center gap-3">
              <ButtonLink href="/signup" size="lg">
                Create your account
              </ButtonLink>
              <ButtonLink href="/signin" variant="outline" size="lg">
                I already have one
              </ButtonLink>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}
