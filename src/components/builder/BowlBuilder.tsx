'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'

const BASES = ['Brown rice', 'Quinoa', 'Baby kale', 'Half rice, half greens']
const PROTEINS = [
  { label: 'No protein', price: 0 },
  { label: 'Grilled chicken', price: 3.5 },
  { label: 'Crispy tofu', price: 2.5 },
  { label: 'Roasted salmon', price: 4.5 }
]
const TOPPINGS = [
  'Avocado',
  'Roasted sweet potato',
  'Chickpeas',
  'Pickled cabbage',
  'Cucumber',
  'Toasted seeds'
]
const DRESSINGS = ['Lemon tahini', 'Green herb', 'Golden turmeric', 'Chili lime']

export function BowlBuilder({ siteSlug }: { siteSlug?: string }) {
  const [base, setBase] = useState(BASES[0])
  const [protein, setProtein] = useState(PROTEINS[0].label)
  const [toppings, setToppings] = useState<string[]>([TOPPINGS[0], TOPPINGS[1], TOPPINGS[2]])
  const [dressing, setDressing] = useState(DRESSINGS[0])
  const proteinPrice = PROTEINS.find((option) => option.label === protein)?.price ?? 0
  const extraToppings = Math.max(0, toppings.length - 3)
  const total = useMemo(
    () => (11.5 + proteinPrice + extraToppings * 0.75).toFixed(2),
    [proteinPrice, extraToppings]
  )
  const message = `${base}; ${protein}; ${toppings.join(', ') || 'no toppings'}; ${dressing}. Estimated total: $${total}.`
  const href = `${siteSlug ? `/${siteSlug}` : ''}/contact?subject=${encodeURIComponent('Custom bowl request')}&message=${encodeURIComponent(message)}`

  function toggleTopping(topping: string) {
    setToppings((current) =>
      current.includes(topping) ? current.filter((item) => item !== topping) : [...current, topping]
    )
  }

  return (
    <section className="grid gap-8 border-y border-line/15 py-7 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14 lg:py-10">
      <div className="space-y-4">
        <p className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
          Made your way
        </p>
        <h2 className="font-display text-4xl leading-[1.02] text-strong sm:text-5xl">
          Build a bowl that feels like you.
        </h2>
        <p className="max-w-md text-base leading-7 text-slate-400">
          Choose a base, add something satisfying, pile on the color and finish with a house
          dressing.
        </p>
        <div className="border-t border-line/15 pt-5">
          <p className="text-xs uppercase tracking-[0.1em] text-slate-500">Your bowl</p>
          <p className="mt-2 text-lg text-strong">
            {base} · {protein}
          </p>
          <p className="mt-1 text-sm leading-6 text-slate-400">
            {toppings.join(', ') || 'Choose your toppings'} · {dressing}
          </p>
          <p className="mt-4 font-display text-3xl text-strong">${total}</p>
          <p className="mt-1 text-xs text-slate-500">
            Illustrative demo pricing. Your menu may vary.
          </p>
          <Link
            href={href}
            className="mt-5 inline-flex min-h-12 items-center bg-strong px-5 text-sm font-semibold text-white transition hover:opacity-90"
          >
            Send this bowl request{' '}
            <span aria-hidden="true" className="ml-3">
              ↗
            </span>
          </Link>
        </div>
      </div>
      <div className="grid content-start gap-7 sm:grid-cols-2">
        <ChoiceGroup
          title="1. Start with a base"
          options={BASES}
          selected={[base]}
          onSelect={(value) => setBase(value)}
        />
        <ChoiceGroup
          title="2. Add your protein"
          options={PROTEINS.map((option) => option.label)}
          selected={[protein]}
          onSelect={(value) => setProtein(value)}
        />
        <ChoiceGroup
          title="3. Choose toppings · 3 included, $0.75 each extra"
          options={TOPPINGS}
          selected={toppings}
          onSelect={toggleTopping}
          multiple
        />
        <ChoiceGroup
          title="4. Choose a dressing"
          options={DRESSINGS}
          selected={[dressing]}
          onSelect={(value) => setDressing(value)}
        />
      </div>
    </section>
  )
}

function ChoiceGroup({
  title,
  options,
  selected,
  onSelect,
  multiple = false
}: {
  title: string
  options: string[]
  selected: string[]
  onSelect: (value: string) => void
  multiple?: boolean
}) {
  return (
    <fieldset className="space-y-3">
      <legend className="text-sm font-semibold text-strong">{title}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => {
          const active = selected.includes(option)
          return (
            <button
              key={option}
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(option)}
              className={`min-h-10 border px-3 text-left text-sm transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--site-accent)] ${active ? 'border-[var(--site-accent)] bg-[var(--site-accent)]/10 text-strong' : 'border-line/15 text-slate-400 hover:border-line/30'}`}
            >
              {multiple && (
                <span aria-hidden="true" className="mr-2">
                  {active ? '✓' : '+'}
                </span>
              )}
              {option}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}
