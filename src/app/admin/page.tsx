import type { Metadata } from 'next'
import Link from 'next/link'
import { prisma } from '@/lib/prisma'
import { getAdminUser } from '@/lib/admin'

export const metadata: Metadata = { title: 'Admin', robots: { index: false, follow: false } }

export default async function AdminOverviewPage() {
  await getAdminUser()
  const [users, sites, published, plans, templates, jobs, recentAudit] = await Promise.all([
    prisma.user.count(),
    prisma.site.count({ where: { deletedAt: null } }),
    prisma.site.count({ where: { published: true, deletedAt: null } }),
    prisma.subscriptionPlan.count(),
    prisma.template.count(),
    prisma.job.groupBy({ by: ['status'], _count: { _all: true } }),
    prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 10 })
  ])

  const stats = [
    { label: 'Users', value: users, href: '/admin/users' },
    { label: 'Sites', value: sites, href: '/dashboard' },
    { label: 'Published', value: published, href: '/dashboard' },
    { label: 'Plans', value: plans, href: '/admin/plans' },
    { label: 'Templates', value: templates, href: '/admin/templates' }
  ]

  const jobsByStatus = Object.fromEntries(
    jobs.map((row) => [row.status, row._count._all])
  ) as Record<string, number>

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight text-strong">Admin overview</h1>
        <p className="mt-2 text-slate-400">Manage users, plans and templates.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {stats.map((stat) => (
          <Link
            key={stat.label}
            href={stat.href}
            className="surface block p-5 transition hover:border-line/20"
          >
            <p className="text-xs uppercase tracking-widest text-slate-500">{stat.label}</p>
            <p className="mt-2 text-2xl font-semibold text-strong">{stat.value}</p>
          </Link>
        ))}
      </div>

      <section className="surface p-6 sm:p-8">
        <h2 className="text-lg font-medium text-strong">Background jobs</h2>
        <dl className="mt-4 flex flex-wrap gap-6 text-sm">
          {['pending', 'processing', 'done', 'failed'].map((status) => (
            <div key={status}>
              <dt className="text-slate-400 capitalize">{status}</dt>
              <dd className="mt-1 text-xl font-semibold text-strong">
                {jobsByStatus[status] ?? 0}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="surface p-6 sm:p-8">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-medium text-strong">Recent audit events</h2>
          <Link href="/admin/audit" className="text-sm text-indigo-300 hover:text-indigo-200">
            View all
          </Link>
        </div>
        {recentAudit.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">No audit events yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-line/5 text-sm">
            {recentAudit.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5"
              >
                <span className="font-mono text-xs text-indigo-300">{entry.action}</span>
                <span className="text-xs text-slate-500">
                  {entry.actorId ?? 'system'} · {new Date(entry.createdAt).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
