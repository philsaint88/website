// Restore a pg_dump custom-format backup into DATABASE_URL.
//
// Guarded: refuses to run unless RESTORE_CONFIRM=yes is set, because it drops
// and recreates objects in the target database.
//
// Usage: RESTORE_CONFIRM=yes npm run db:restore -- backups/backup-<stamp>.dump
import { spawn } from 'node:child_process'
import { access } from 'node:fs/promises'
import path from 'node:path'

if (!process.env.DATABASE_URL) {
  try {
    process.loadEnvFile('.env')
  } catch {
    // No .env file; rely on the ambient environment.
  }
}

if (process.env.RESTORE_CONFIRM !== 'yes') {
  console.error('Refusing to restore: set RESTORE_CONFIRM=yes to overwrite the target database.')
  process.exit(1)
}

const databaseUrl = process.env.DATABASE_URL
if (!databaseUrl) {
  console.error('DATABASE_URL is required')
  process.exit(1)
}

const fileArg = process.argv[2]
if (!fileArg) {
  console.error('Usage: RESTORE_CONFIRM=yes npm run db:restore -- <backup.dump>')
  process.exit(1)
}
const file = path.resolve(fileArg)
try {
  await access(file)
} catch {
  console.error(`Backup file not found: ${file}`)
  process.exit(1)
}

const child = spawn(
  'pg_restore',
  ['--clean', '--if-exists', '--no-owner', '--no-privileges', '--dbname', databaseUrl, file],
  { stdio: 'inherit' }
)

child.on('error', (error) => {
  console.error('Failed to start pg_restore. Is the postgres client installed?', error.message)
  process.exit(1)
})

child.on('exit', (code) => {
  if (code !== 0) {
    console.error(`pg_restore exited with code ${code}`)
    process.exit(code ?? 1)
  }
  console.info(`Restore complete from ${file}`)
})
