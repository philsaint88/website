import type { ReactNode } from 'react'
import { getAdminUser } from '@/lib/admin'
import { AppHeader } from '@/components/layout/AppHeader'
import { AdminNav } from './AdminNav'

export default async function AdminLayout({ children }: { children: ReactNode }) {
  const user = await getAdminUser()
  return (
    <div className="flex min-h-screen flex-col">
      <AppHeader email={user.email} />
      <main className="container flex-1 space-y-8 py-8">
        <AdminNav />
        {children}
      </main>
    </div>
  )
}
