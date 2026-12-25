import { NextResponse } from 'next/server'

export const dynamic = 'force-dynamic'

/** Liveness probe: process is up (no dependencies checked). */
export function GET() {
  return NextResponse.json({
    status: 'ok',
    time: new Date().toISOString(),
    uptime: Math.floor(process.uptime())
  })
}
