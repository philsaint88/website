'use client'
import { useEffect, useRef } from 'react'
import clsx from 'clsx'

/**
 * A plain-text, on-canvas editable region. The text is written to the DOM once
 * on mount (so React never fights the caret) and read back as `textContent` on
 * commit, which keeps stored values plain text — no HTML, no XSS surface.
 *
 * This is the only part of the shared block renderer that needs client hooks,
 * so it lives in its own `'use client'` module: `BlockView` stays a Server
 * Component on published pages and pulls this in only while editing.
 */
export function EditableText({
  value,
  className,
  multiline = false,
  onCommit,
  onCancel
}: {
  value: string
  className?: string
  multiline?: boolean
  onCommit: (next: string) => void
  onCancel: () => void
}) {
  const ref = useRef<HTMLSpanElement | null>(null)
  const done = useRef(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    el.textContent = value
    el.focus()
    // Drop the caret at the end so typing continues the existing text.
    const range = document.createRange()
    range.selectNodeContents(el)
    range.collapse(false)
    const selection = window.getSelection()
    selection?.removeAllRanges()
    selection?.addRange(range)
    // Mount-only: re-running would clobber the caret on every keystroke.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function finish(keep: boolean) {
    if (done.current) return
    done.current = true
    const next = (ref.current?.textContent ?? '').trim()
    // An unchanged edit shouldn't add an undo step or trigger a save.
    if (keep && next !== value.trim()) onCommit(next)
    else onCancel()
  }

  return (
    <span
      ref={ref}
      role="textbox"
      aria-multiline={multiline || undefined}
      aria-label="Edit text"
      contentEditable
      suppressContentEditableWarning
      className={clsx(
        'block rounded outline-none ring-2 ring-indigo-400/50 ring-offset-0',
        className
      )}
      onBlur={() => finish(true)}
      onKeyDown={(event) => {
        // Keep Delete/Ctrl+Z shortcuts from firing while typing.
        event.stopPropagation()
        if (event.key === 'Escape') {
          event.preventDefault()
          finish(false)
        } else if (event.key === 'Enter' && !multiline) {
          event.preventDefault()
          finish(true)
        }
      }}
    />
  )
}
