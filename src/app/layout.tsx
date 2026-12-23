import './globals.css'
import type { Metadata } from 'next'
import type { ReactNode } from 'react'

export const metadata: Metadata = {
  title: {
    default: 'Foundry — Design and ship beautiful sites',
    template: '%s · Foundry'
  },
  description:
    'A modern website builder with a drag-and-drop canvas, templates, subscriptions and email workflows.'
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen">{children}</body>
    </html>
  )
}
