import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import { prisma } from '@/lib/prisma'
import { getCurrentUser, getOwnedSite } from '@/lib/authz'
import { AppHeader } from '@/components/layout/AppHeader'
import { markInquiryRead } from './actions'

export const metadata: Metadata = { title: 'Enquiries', robots: { index: false, follow: false } }

export default async function SiteInquiriesPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const user = await getCurrentUser()
  if (!user) redirect('/signin')
  const site = await getOwnedSite(id, user.id)
  if (!site) notFound()

  const inquiries = await prisma.siteInquiry.findMany({
    where: { siteId: site.id },
    orderBy: { createdAt: 'desc' },
    take: 100
  })
  const unread = inquiries.filter((inquiry) => !inquiry.readAt).length

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader email={user.email} />
      <main className="container flex-1 space-y-8 py-10">
        <header>
          <Link href="/dashboard" className="text-sm text-slate-400 hover:text-indigo-300">
            ← Back to dashboard
          </Link>
          <div className="mt-3 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h1 className="text-3xl font-semibold tracking-tight text-strong">Enquiries</h1>
              <p className="mt-2 text-slate-400">Messages sent to {site.name}.</p>
            </div>
            <p className="text-sm text-slate-500">
              {unread} unread · {inquiries.length} recent
            </p>
          </div>
        </header>

        {inquiries.length === 0 ? (
          <section className="surface px-6 py-12 text-center">
            <h2 className="text-lg font-medium text-strong">No enquiries yet</h2>
            <p className="mt-2 text-sm text-slate-400">
              Messages from your published site will appear here.
            </p>
          </section>
        ) : (
          <div className="space-y-3">
            {inquiries.map((inquiry) => (
              <article key={inquiry.id} className="surface p-5 sm:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-medium text-strong">{inquiry.name}</h2>
                      {!inquiry.readAt && (
                        <span className="rounded-full bg-indigo-500/15 px-2 py-0.5 text-[11px] font-medium text-indigo-200">
                          New
                        </span>
                      )}
                    </div>
                    <a
                      href={`mailto:${inquiry.email}`}
                      className="mt-1 inline-block text-sm text-indigo-300 underline underline-offset-4"
                    >
                      {inquiry.email}
                    </a>
                    {inquiry.subject && (
                      <p className="mt-4 font-medium text-slate-200">{inquiry.subject}</p>
                    )}
                    <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-slate-300">
                      {inquiry.message}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-2">
                    <time
                      className="text-xs text-slate-500"
                      dateTime={inquiry.createdAt.toISOString()}
                    >
                      {inquiry.createdAt.toLocaleString()}
                    </time>
                    {!inquiry.readAt && (
                      <form action={markInquiryRead}>
                        <input type="hidden" name="siteId" value={site.id} />
                        <input type="hidden" name="inquiryId" value={inquiry.id} />
                        <button
                          type="submit"
                          className="min-h-9 rounded-lg border border-line/15 px-3 text-xs text-slate-300 transition hover:bg-surface/5"
                        >
                          Mark read
                        </button>
                      </form>
                    )}
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}
