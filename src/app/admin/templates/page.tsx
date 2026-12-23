import type { Metadata } from 'next'
import { prisma } from '@/lib/prisma'
import { getAdminUser } from '@/lib/admin'
import { Button } from '@/components/ui/Button'
import { ConfirmButton } from '@/components/ui/ConfirmButton'
import { createTemplate, updateTemplate, deleteTemplate } from './actions'

export const metadata: Metadata = {
  title: 'Admin · Templates',
  robots: { index: false, follow: false }
}

const ERRORS: Record<string, string> = {
  invalid: 'Name, category and valid block JSON are required.',
  exists: 'A template with that name already exists.',
  save: 'Could not save the template.'
}

export default async function AdminTemplatesPage({
  searchParams
}: {
  searchParams: Promise<{ error?: string; saved?: string }>
}) {
  await getAdminUser()
  const query = await searchParams
  const [templates, plans] = await Promise.all([
    prisma.template.findMany({
      orderBy: { name: 'asc' },
      include: { plans: { select: { id: true } } }
    }),
    prisma.subscriptionPlan.findMany({
      orderBy: { priceCents: 'asc' },
      select: { id: true, name: true }
    })
  ])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-strong">Templates</h1>
        <p className="mt-1 text-sm text-slate-400">
          Template content is validated with the builder node schema on save.
        </p>
      </div>

      {query.saved && (
        <p
          role="status"
          className="rounded-xl border border-emerald-400/25 bg-emerald-500/10 px-3.5 py-2.5 text-sm text-emerald-200"
        >
          Template saved.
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
        <h2 className="text-lg font-medium text-strong">Create template</h2>
        <form action={createTemplate} className="mt-4 grid gap-4 sm:grid-cols-2">
          <label className="space-y-1.5">
            <span className="text-sm text-slate-300">Name</span>
            <input name="name" required placeholder="Product Launch" className="field" />
          </label>
          <label className="space-y-1.5">
            <span className="text-sm text-slate-300">Category</span>
            <input name="category" required placeholder="Landing" className="field" />
          </label>
          <fieldset className="sm:col-span-2">
            <legend className="text-sm text-slate-300">Plans</legend>
            <div className="mt-2 flex flex-wrap gap-4 text-sm text-slate-300">
              {plans.map((plan) => (
                <label key={plan.id} className="flex items-center gap-2">
                  <input type="checkbox" name="plans" value={plan.id} />
                  {plan.name}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="sm:col-span-2">
            <Button type="submit">Create template</Button>
          </div>
        </form>
      </section>

      <div className="space-y-4">
        {templates.map((template) => {
          const assigned = new Set(template.plans.map((plan) => plan.id))
          return (
            <section key={template.id} className="surface p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-medium text-strong">{template.name}</h2>
                <form action={deleteTemplate}>
                  <input type="hidden" name="templateId" value={template.id} />
                  <ConfirmButton
                    type="submit"
                    confirmText={`Delete template "${template.name}"?`}
                    className="rounded-lg border border-rose-400/30 px-3 py-1 text-xs text-rose-200 transition hover:bg-rose-500/10"
                  >
                    Delete template
                  </ConfirmButton>
                </form>
              </div>
              <form action={updateTemplate} className="mt-4 space-y-4">
                <input type="hidden" name="templateId" value={template.id} />
                <div className="grid gap-4 sm:grid-cols-2">
                  <label className="space-y-1.5">
                    <span className="text-sm text-slate-300">Name</span>
                    <input name="name" defaultValue={template.name} required className="field" />
                  </label>
                  <label className="space-y-1.5">
                    <span className="text-sm text-slate-300">Category</span>
                    <input
                      name="category"
                      defaultValue={template.category}
                      required
                      className="field"
                    />
                  </label>
                </div>
                <fieldset>
                  <legend className="text-sm text-slate-300">Plans</legend>
                  <div className="mt-2 flex flex-wrap gap-4 text-sm text-slate-300">
                    {plans.map((plan) => (
                      <label key={plan.id} className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          name="plans"
                          value={plan.id}
                          defaultChecked={assigned.has(plan.id)}
                        />
                        {plan.name}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <label className="block space-y-1.5">
                  <span className="text-sm text-slate-300">Blocks (JSON)</span>
                  <textarea
                    name="data"
                    defaultValue={JSON.stringify(template.data, null, 2)}
                    className="field min-h-[12rem] font-mono text-xs"
                  />
                </label>
                <Button type="submit" size="sm">
                  Save template
                </Button>
              </form>
            </section>
          )
        })}
      </div>
    </div>
  )
}
