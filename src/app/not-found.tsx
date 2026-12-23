import { ButtonLink } from '@/components/ui/Button'
import { Logo } from '@/components/brand/Logo'

export default function NotFound() {
  return (
    <div className="flex min-h-screen flex-col">
      <div className="container flex h-16 items-center">
        <Logo />
      </div>
      <main className="container flex flex-1 items-center justify-center py-16">
        <div className="surface w-full max-w-md p-8 text-center">
          <p className="gradient-text text-5xl font-semibold tracking-tight">404</p>
          <h1 className="mt-4 text-xl font-semibold text-strong">Page not found</h1>
          <p className="mt-2 text-sm text-slate-400">
            The page you&apos;re looking for doesn&apos;t exist or you don&apos;t have access to it.
          </p>
          <div className="mt-6 flex justify-center gap-3">
            <ButtonLink href="/dashboard">Go to dashboard</ButtonLink>
            <ButtonLink href="/" variant="outline">
              Home
            </ButtonLink>
          </div>
        </div>
      </main>
    </div>
  )
}
