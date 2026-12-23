'use client'

// Replaces the root layout when an error escapes every other boundary, so it
// ships its own document shell and inline styles (no Tailwind dependency).
export default function GlobalError({
  error,
  reset
}: {
  error: Error & { digest?: string }
  reset: () => void
}) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: '#070711',
          color: '#e2e8f0',
          fontFamily: 'ui-sans-serif, system-ui, -apple-system, Segoe UI, Roboto, sans-serif'
        }}
      >
        <div style={{ maxWidth: 420, padding: 32, textAlign: 'center' }}>
          <h1 style={{ fontSize: 20, fontWeight: 600, margin: 0 }}>Application error</h1>
          <p style={{ marginTop: 12, color: '#94a3b8', fontSize: 14 }}>
            A critical error occurred. Please reload the page.
          </p>
          {error.digest ? (
            <p style={{ marginTop: 8, color: '#64748b', fontSize: 12 }}>
              Reference: {error.digest}
            </p>
          ) : null}
          <button
            type="button"
            onClick={() => reset()}
            style={{
              marginTop: 24,
              padding: '10px 20px',
              borderRadius: 12,
              border: 'none',
              cursor: 'pointer',
              fontWeight: 500,
              color: '#fff',
              background: 'linear-gradient(to right, #6366f1, #8b5cf6)'
            }}
          >
            Reload
          </button>
        </div>
      </body>
    </html>
  )
}
