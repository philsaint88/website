import Link from 'next/link'
import clsx from 'clsx'
import type { ButtonHTMLAttributes, ComponentProps } from 'react'

type Variant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger'
type Size = 'sm' | 'md' | 'lg'

const base =
  'inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-xl font-medium transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400/60 focus-visible:ring-offset-2 focus-visible:ring-offset-ink-950 disabled:pointer-events-none disabled:opacity-50'

const variants: Record<Variant, string> = {
  primary:
    // Keeps a literal white: the label sits on an accent gradient in both themes.
    'bg-gradient-to-r from-indigo-500 to-violet-500 text-white shadow-glow hover:from-indigo-400 hover:to-violet-400 hover:-translate-y-px',
  secondary: 'border border-line/10 bg-surface/10 text-slate-100 hover:bg-surface/[0.16]',
  outline: 'border border-line/15 text-slate-200 hover:border-line/25 hover:bg-surface/5',
  ghost: 'text-slate-300 hover:bg-surface/5 hover:text-strong',
  danger: 'bg-rose-500/90 text-white hover:bg-rose-500'
}

const sizes: Record<Size, string> = {
  sm: 'h-9 px-3.5 text-sm',
  md: 'h-11 px-5 text-sm',
  lg: 'h-12 px-6 text-[15px]'
}

export function buttonClass(options?: { variant?: Variant; size?: Size; className?: string }) {
  const { variant = 'primary', size = 'md', className } = options ?? {}
  return clsx(base, variants[variant], sizes[size], className)
}

export function Button({
  variant,
  size,
  className,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: Size }) {
  return <button className={buttonClass({ variant, size, className })} {...props} />
}

export function ButtonLink({
  variant,
  size,
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClass({ variant, size, className })} {...props} />
}
