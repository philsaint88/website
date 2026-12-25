'use client'

import Image from 'next/image'
import Link from 'next/link'
import { useMemo, useState } from 'react'
import type { BuilderEntry } from './types'

export function PropertyListingGrid({
  entries,
  siteSlug,
  editing = false
}: {
  entries: BuilderEntry[]
  siteSlug?: string
  editing?: boolean
}) {
  const [query, setQuery] = useState('')
  const [propertyType, setPropertyType] = useState('All homes')
  const [location, setLocation] = useState('Anywhere along the coast')
  const types = useMemo(
    () => [
      'All homes',
      ...new Set(entries.map((entry) => entry.meta?.split(' · ')[0]).filter(Boolean))
    ],
    [entries]
  )
  const locations = useMemo(
    () => [
      'Anywhere along the coast',
      ...new Set(entries.map((entry) => entry.body?.split(' · ').slice(-1)[0]).filter(Boolean))
    ],
    [entries]
  )
  const visible = entries.filter((entry) => {
    const matchesQuery = `${entry.title} ${entry.meta} ${entry.body}`
      .toLowerCase()
      .includes(query.toLowerCase())
    const matchesType = propertyType === 'All homes' || entry.meta?.startsWith(propertyType)
    const entryLocation = entry.body?.split(' · ').slice(-1)[0]
    const matchesLocation = location === 'Anywhere along the coast' || entryLocation === location
    return matchesQuery && matchesType && matchesLocation
  })

  return (
    <div className="space-y-6">
      {!editing && (
        <div className="grid gap-3 border-y border-line/15 py-4 sm:grid-cols-[1.2fr_0.8fr_0.8fr_auto] sm:items-end">
          <label className="block text-xs text-slate-400">
            Neighborhood or keyword
            <input
              aria-label="Search homes by neighborhood or keyword"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Try La Jolla or ocean view"
              className="field mt-2 h-11 w-full rounded-none"
            />
          </label>
          <label className="block text-xs text-slate-400">
            Neighborhood
            <select
              aria-label="Filter homes by neighborhood"
              value={location}
              onChange={(event) => setLocation(event.target.value)}
              className="field mt-2 h-11 w-full rounded-none"
            >
              {locations.map((place) => (
                <option key={place} value={place}>
                  {place}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-xs text-slate-400">
            Property type
            <select
              aria-label="Filter homes by property type"
              value={propertyType}
              onChange={(event) => setPropertyType(event.target.value)}
              className="field mt-2 h-11 w-full rounded-none"
            >
              {types.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </label>
          <span aria-live="polite" className="pb-3 text-xs text-slate-500">
            {visible.length} {visible.length === 1 ? 'home' : 'homes'} to explore
          </span>
        </div>
      )}
      {visible.length ? (
        <div className="grid gap-x-5 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
          {visible.map((entry, index) => {
            const image = entry.image
            return (
              <article key={`${entry.title}-${index}`} className="group min-w-0">
                <div className="relative aspect-[1.12] overflow-hidden bg-surface/10">
                  {image ? (
                    <Image
                      src={image}
                      alt={
                        entry.title
                          ? `${entry.title}, ${entry.body ?? 'coastal home'}`
                          : 'Featured home'
                      }
                      fill
                      sizes="(min-width: 1024px) 32vw, (min-width: 640px) 48vw, 100vw"
                      unoptimized={/^https?:\/\//i.test(image)}
                      className="object-cover transition-transform duration-500 group-hover:scale-[1.025]"
                    />
                  ) : (
                    <div className="absolute inset-0 bg-surface/10" />
                  )}
                  <span className="absolute left-3 top-3 bg-white px-2.5 py-1.5 text-[0.62rem] font-semibold uppercase tracking-[0.08em] text-slate-900">
                    {entry.meta?.split(' · ')[0] ?? 'For sale'}
                  </span>
                </div>
                <div className="pt-4">
                  <p className="text-[0.64rem] font-medium uppercase tracking-[0.1em] text-slate-400">
                    {entry.body?.split(' · ').slice(-1)[0] ?? 'San Diego coast'}
                  </p>
                  <div className="mt-1 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
                    <h3 className="font-display text-2xl text-strong">
                      {entry.title ?? 'Coastal home'}
                    </h3>
                    <span className="text-sm font-medium text-strong">
                      {entry.meta?.split(' · ').find((part) => part.startsWith('$'))}
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-6 text-slate-400">{entry.body}</p>
                  {!editing && (
                    <Link
                      href={
                        siteSlug
                          ? `/${siteSlug}/contact?home=${encodeURIComponent(entry.title ?? 'Coastal home')}`
                          : '/contact'
                      }
                      className="mt-4 inline-flex min-h-11 items-center border-b border-line/20 text-sm font-medium text-strong transition hover:border-current"
                    >
                      Ask about this home{' '}
                      <span aria-hidden="true" className="ml-2">
                        ↗
                      </span>
                    </Link>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      ) : (
        <p className="py-10 text-center text-sm text-slate-400">
          No homes match those filters. Try another neighborhood or property type.
        </p>
      )}
    </div>
  )
}
