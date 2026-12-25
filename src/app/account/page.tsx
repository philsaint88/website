import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import bcrypt from 'bcryptjs'
import { signOut } from '@/auth'
import { prisma } from '@/lib/prisma'
import { getCurrentUser } from '@/lib/authz'
import { removeUpload } from '@/lib/storage'
import { logAudit } from '@/lib/audit'
import { logger } from '@/lib/logger'
import { AppHeader } from '@/components/layout/AppHeader'
import { Button, buttonClass } from '@/components/ui/Button'

export const metadata: Metadata = {
  title: 'Account',
  robots: { index: false, follow: false }
}

const ERROR_MESSAGES: Record<string, string> = {
  password: 'Your current password is incorrect.',
  confirm: 'Tick the confirmation box before deleting your account.'
}

export default async function AccountPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const { error } = await searchParams
  const user = await getCurrentUser()
  if (!user) redirect('/signin')

  async function deleteAccount(formData: FormData) {
    'use server'
    const current = await getCurrentUser()
    if (!current) redirect('/signin')

    const password = String(formData.get('password') || '')
    const confirmed = formData.get('confirm') === 'on'
    if (!confirmed) redirect('/account?error=confirm')

    const record = await prisma.user.findUnique({
      where: { id: current.id },
      select: { passwordHash: true, assets: { select: { key: true } } }
    })
    if (!record || !(await bcrypt.compare(password, record.passwordHash))) {
      redirect('/account?error=password')
    }

    try {
      // Cascades remove sites, pages, versions, assets and tokens.
      await prisma.user.delete({ where: { id: current.id } })
    } catch (deleteError) {
      logger.error('account_delete_failed', { userId: current.id, error: deleteError })
      redirect('/account?error=delete')
    }

    // Best-effort cleanup of files on disk after the row is gone.
    for (const asset of record.assets) {
      await removeUpload(asset.key).catch((cleanupError) =>
        logger.warn('account_asset_cleanup_failed', { key: asset.key, error: cleanupError })
      )
    }

    logger.info('account_deleted', { userId: current.id })
    await logAudit({
      actorId: current.id,
      action: 'account.delete',
      targetType: 'user',
      targetId: current.id
    })
    await signOut({ redirectTo: '/' })
  }

  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader email={user.email} />
      <main className="container flex-1 space-y-8 py-10">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-strong">Account</h1>
          <p className="mt-2 text-slate-400">Manage your account and data.</p>
        </div>

        <section className="surface p-6 sm:p-8">
          <h2 className="text-lg font-medium text-strong">Profile</h2>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex gap-3">
              <dt className="w-24 text-slate-400">Email</dt>
              <dd className="text-slate-100">{user.email}</dd>
            </div>
            <div className="flex gap-3">
              <dt className="w-24 text-slate-400">Name</dt>
              <dd className="text-slate-100">{user.name || '—'}</dd>
            </div>
            <div className="flex gap-3">
              <dt className="w-24 text-slate-400">Role</dt>
              <dd className="text-slate-100">{user.role}</dd>
            </div>
          </dl>
          <p className="mt-4 text-xs text-slate-500">
            Signed in as a JWT session. Changing your password via the reset flow signs out other
            devices.
          </p>
        </section>

        <section className="surface p-6 sm:p-8">
          <h2 className="text-lg font-medium text-strong">Export your data</h2>
          <p className="mt-1 text-sm text-slate-400">
            Download a JSON copy of your profile, sites, page content, publish history, uploaded
            asset metadata and subscription.
          </p>
          {/* API download endpoint; a plain anchor is intended here. */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/api/account/export" className={buttonClass({ variant: 'outline' }) + ' mt-4'}>
            Download my data
          </a>
        </section>

        <section className="rounded-2xl border border-rose-400/25 bg-rose-500/[0.04] p-6 sm:p-8">
          <h2 className="text-lg font-medium text-rose-200">Delete account</h2>
          <p className="mt-1 text-sm text-slate-400">
            This permanently deletes your account, every site and version, uploaded images and
            subscription record. This cannot be undone.
          </p>
          {error && (
            <p
              role="alert"
              className="mt-4 rounded-xl border border-rose-400/20 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200"
            >
              {ERROR_MESSAGES[error] ?? 'Could not delete your account. Please try again.'}
            </p>
          )}
          <form action={deleteAccount} className="mt-5 space-y-4">
            <label className="block space-y-1.5">
              <span className="text-sm text-slate-300">Confirm with your password</span>
              <input
                name="password"
                type="password"
                required
                autoComplete="current-password"
                className="field"
              />
            </label>
            <label className="flex items-start gap-2.5 text-sm text-slate-300">
              <input type="checkbox" name="confirm" required className="mt-0.5" />
              <span>I understand this permanently deletes my account and all of my sites.</span>
            </label>
            <Button type="submit" variant="danger">
              Permanently delete my account
            </Button>
          </form>
        </section>
      </main>
    </div>
  )
}
