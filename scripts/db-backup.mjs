// Backup the Postgres database to a timestamped pg_dump custom-format file.
//
// Usage: npm run db:backup   (uses DATABASE_URL, or the first .env file found)
// Output: $BACKUP_DIR or ./backups / backup-<timestamp>.dump
import { spawn } from 'node:child_process'
import { mkdir, stat } from 'node:fs/promises'
import path from 'node:path'

if (!process.env.DATABASE_URL) {
  try {
    process.loadEnvFile('.env')
  } catch {
    // No .env file; rely on the ambient environment.
  }
}

const databaseUrl = process.env.DATABASE_URL
if (!databaseUrl) {
  console.error('DATABASE_URL is required')
  process.exit(1)
}

const dir = path.resolve(process.env.BACKUP_DIR || 'backups')
await mkdir(dir, { recursive: true })
const stamp = new Date().toISOString().replace(/[:.]/g, '-')
const file = path.join(dir, `backup-${stamp}.dump`)

const child = spawn(
  'pg_dump',
  ['--no-owner', '--no-privileges', '--format=custom', '--file', file, databaseUrl],
  { stdio: 'inherit' }
)

child.on('error', (error) => {
  console.error('Failed to start pg_dump. Is the postgres client installed?', error.message)
  process.exit(1)
})

child.on('exit', async (code) => {
  if (code !== 0) {
    console.error(`pg_dump exited with code ${code}`)
    process.exit(code ?? 1)
  }
  const info = await stat(file)
  console.info(`Backup written: ${file} (${(info.size / 1024).toFixed(1)} KB)`)
})
