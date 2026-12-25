'use client'
import type { ButtonHTMLAttributes } from 'react'

/** Submit button that asks for confirmation before letting the form submit. */
export function ConfirmButton({
  confirmText,
  onClick,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { confirmText: string }) {
  return (
    <button
      {...props}
      onClick={(event) => {
        if (!window.confirm(confirmText)) {
          event.preventDefault()
          return
        }
        onClick?.(event)
      }}
    />
  )
}
