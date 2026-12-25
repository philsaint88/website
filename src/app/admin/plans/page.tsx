import type { Metadata } from 'next'
import { prisma } from '@/lib/prisma'
import { getAdminUser } from '@/lib/admin'
import { Button } from '@/components/ui/Button'
import { createPlan, updatePlan } from './actions'

export const metadata: Metadata = {
  title: 'Admin · Plans',
  robots: { index: false, follow: false }
}

const ERRORS: Record<string, string> = {
  invalid: 'Enter a plan name and a non-negative price in cents.',
  exists: 'A plan with that name already exists.',
  save: 'Could not save the plan.'
}

export default async function AdminPlansPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string; saved?: string }>
}) {
  await getAdminUser()
  const query = await searchParams
  const plans = await prisma.subscriptionPlan.findMany({
    orderBy: { priceCents: 'asc' },
    include: { _count: { select: { subscriptions: true } } }
  })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-strong">Plans</h1>
        <p className="mt-1 text-sm text-slate-400">
          Prices are in cents. Changing a price resets its cached Stripe price.
        </p>
      </div>

      {query.saved && (
        <p
          role="status"
          className="rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3.5 py-2.5 text-sm text-emerald-200"
        >
          Plan saved.
        </p>
      )}
      {query.error && (
        <p
          role="alert"
          className="rounded-xl border border-rose-400/25 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-200"
        >
          {ERRORS[query.error] ?? 'Something went wrong.'}
        </p>
      )}

      <section className="surface p-6">
        <h2 className="text-lg font-medium text-strong">Create plan</h2>
        <form action={createPlan} className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <label className="space-y-1.5">
            <span className="text-sm text-slate-300">Name</span>
            <input name="name" required placeholder="Team" className="field" />
          </label>
          <label className="space-y-1.5">
            <span className="text-sm text-slate-300">Price (cents/month)</span>
            <input
              name="priceCents"
              type="number"
              min={0}
              required
              placeholder="4900"
              className="field"
            />
          </label>
          <label className="space-y-1.5 sm:col-span-2 lg:col-span-1">
            <span className="text-sm text-slate-300">Features (comma or newline separated)</span>
            <input name="features" placeholder="text, heading, quote" className="field" />
          </label>
          <div className="sm:col-span-2 lg:col-span-3">
            <Button type="submit">Create plan</Button>
          </div>
        </form>
      </section>

      <div className="space-y-4">
        {plans.map((plan) => (
          <section key={plan.id} className="surface p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-lg font-medium text-strong">{plan.name}</h2>
              <span className="text-xs text-slate-500">
                {plan._count.subscriptions} subscription(s)
                {plan.stripePriceId ? ` · ${plan.stripePriceId}` : ' · no Stripe price yet'}
              </span>
            </div>
            <form action={updatePlan} className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <input type="hidden" name="planId" value={plan.id} />
              <label className="space-y-1.5">
                <span className="text-sm text-slate-300">Name</span>
                <input name="name" defaultValue={plan.name} required className="field" />
              </label>
              <label className="space-y-1.5">
                <span className="text-sm text-slate-300">Price (cents/month)</span>
                <input
                  name="priceCents"
                  type="number"
                  min={0}
                  defaultValue={plan.priceCents}
                  required
                  className="field"
                />
              </label>
              <label className="space-y-1.5 sm:col-span-2 lg:col-span-1">
                <span className="text-sm text-slate-300">Features</span>
                <input name="features" defaultValue={plan.features.join(', ')} className="field" />
              </label>
              <div className="sm:col-span-2 lg:col-span-3">
                <Button type="submit" size="sm">
                  Save plan
                </Button>
              </div>
            </form>
          </section>
        ))}
      </div>
    </div>
  )
}
