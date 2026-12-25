import { prisma } from '../src/lib/prisma'
import { processDueJobs } from '../src/lib/jobs'

const intervalMs = Number(process.env.WORKER_INTERVAL_MS || 5000)
let running = true
let loopPromise: Promise<void> | null = null

async function loop() {
  while (running) {
    try {
      const result = await processDueJobs()
      if (result.processed || result.failed || result.retried) {
        console.info(
          `Jobs: processed=${result.processed} retried=${result.retried} failed=${result.failed}`
        )
      }
    } catch (error) {
      console.error('Job worker iteration failed', error)
    }
    await new Promise((resolve) => setTimeout(resolve, intervalMs))
  }
}

async function shutdown(signal: string) {
  console.info(`Worker received ${signal}; shutting down`)
  running = false
  if (loopPromise) await loopPromise
  await prisma.$disconnect()
  process.exit(0)
}

process.on('SIGINT', () => void shutdown('SIGINT'))
process.on('SIGTERM', () => void shutdown('SIGTERM'))

console.info(`Job worker started (interval ${intervalMs}ms)`)
loopPromise = loop()
