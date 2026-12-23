'use client'
import { useCallback, useSyncExternalStore } from 'react'
import clsx from 'clsx'
import { THEME_COLORS, THEME_STORAGE_KEY } from './theme'

type Theme = 'dark' | 'light'

// The inline script in the root layout has already applied the persisted theme
// before paint. `useSyncExternalStore` reads that back after hydration (server
// snapshot is the dark default) without a setState-in-effect cascading render.
const themeListeners = new Set<() => void>()

function subscribeToTheme(onChange: () => void) {
  themeListeners.add(onChange)
  return () => {
    themeListeners.delete(onChange)
  }
}

function readTheme(): Theme {
  return document.documentElement.classList.contains('light') ? 'light' : 'dark'
}

function readServerTheme(): Theme {
  return 'dark'
}

export function ThemeToggle({ className }: { className?: string }) {
  const theme = useSyncExternalStore(subscribeToTheme, readTheme, readServerTheme)

  const toggle = useCallback(() => {
    const next: Theme = readTheme() === 'light' ? 'dark' : 'light'

    document.documentElement.classList.toggle('light', next === 'light')
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[next])
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, next)
    } catch (error) {
      /* Storage can be unavailable (private browsing): the session still switches. */
    }

    themeListeners.forEach((notify) => notify())
  }, [])

  const next: Theme = theme === 'light' ? 'dark' : 'light'
  const label = `Switch to ${next} theme`

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={label}
      title={label}
      className={clsx(
        'inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-line/10 text-slate-400 transition hover:bg-surface/5 hover:text-strong focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/60',
        className
      )}
    >
      {theme === 'dark' ? (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.8" />
          <path
            d="M12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6l1.4 1.4m10 10 1.4 1.4m0-12.8-1.4 1.4m-10 10-1.4 1.4"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" aria-hidden="true">
          <path
            d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5Z"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
        </svg>
      )}
    </button>
  )
}
