import type { Metadata } from 'next'
import { prisma } from '@/lib/prisma'
import { getAdminUser } from '@/lib/admin'

export const metadata: Metadata = {
  title: 'Admin · Audit log',
  robots: { index: false, follow: false }
}

export default async function AdminAuditPage() {
  await getAdminUser()
  const entries = await prisma.auditLog.findMany({
    orderBy: { createdAt: 'desc' },
    take: 100
  })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-strong">Audit log</h1>
        <p className="mt-1 text-sm text-slate-400">Latest 100 sensitive actions.</p>
      </div>

      {entries.length === 0 ? (
        <p className="surface p-6 text-sm text-slate-500">No audit events recorded yet.</p>
      ) : (
        <div className="surface overflow-x-auto">
          <table className="w-full min-w-[48rem] text-left text-sm">
            <thead className="border-b border-line/10 text-xs uppercase tracking-widest text-slate-500">
              <tr>
                <th className="px-4 py-3 font-medium">Time</th>
                <th className="px-4 py-3 font-medium">Action</th>
                <th className="px-4 py-3 font-medium">Actor</th>
                <th className="px-4 py-3 font-medium">Target</th>
                <th className="px-4 py-3 font-medium">Metadata</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line/5">
              {entries.map((entry) => (
                <tr key={entry.id}>
                  <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-500">
                    {new Date(entry.createdAt).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 font-mono text-xs text-indigo-300">{entry.action}</td>
                  <td className="px-4 py-3 text-xs text-slate-300">{entry.actorId ?? 'system'}</td>
                  <td className="px-4 py-3 text-xs text-slate-300">
                    {entry.targetType ? `${entry.targetType}:${entry.targetId ?? ''}` : '—'}
                  </td>
                  <td className="max-w-xs truncate px-4 py-3 font-mono text-xs text-slate-500">
                    {entry.metadata ? JSON.stringify(entry.metadata) : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
