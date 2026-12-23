// Fails the build when a route's first-load JS exceeds its budget.
//
// Next 16 no longer emits `app-build-manifest.json`, so per-route first-load JS
// is reconstructed from the route's client-reference manifest: the non-async
// chunks every client module needs, plus that route's entry chunks, plus the
// app-wide root chunks. Sizes are gzipped, which is what a browser downloads.
// Run after `npm run build`.
import { readFile, stat } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import path from 'node:path'

const NEXT_DIR = '.next'

/** Gzipped first-load JS budget per route, in kilobytes. */
const BUDGETS_KB = {
  '/': 195,
  '/signin': 195,
  '/signup': 200,
  '/dashboard': 198,
  '/templates': 198,
  '/builder': 285
}

/** Route path -> client-reference manifest emitted by `next build`. */
function manifestPath(route) {
  const dir = path.join(NEXT_DIR, 'server', 'app', route === '/' ? '' : route.slice(1))
  return path.join(dir, 'page_client-reference-manifest.js')
}

const gzipCache = new Map()
async function gzipSize(chunk) {
  const file = path.join(NEXT_DIR, chunk)
  if (gzipCache.has(file)) return gzipCache.get(file)
  let size = 0
  try {
    size = gzipSync(await readFile(file)).length
  } catch {
    size = 0
  }
  gzipCache.set(file, size)
  return size
}

const kb = (bytes) => Math.round((bytes / 1024) * 10) / 10

/** Shared chunks every route loads (framework, main, polyfills). */
async function sharedChunks() {
  try {
    const manifest = JSON.parse(await readFile(path.join(NEXT_DIR, 'build-manifest.json'), 'utf8'))
    return [...(manifest.rootMainFiles ?? []), ...(manifest.polyfillFiles ?? [])]
  } catch {
    return []
  }
}

/**
 * The manifest is emitted as an assignment to a global, e.g.
 * `globalThis.__RSC_MANIFEST["/builder/page"] = {...}`. Pull out the JSON.
 */
function parseManifest(source) {
  const match = source.match(/globalThis\.__RSC_MANIFEST\[[^\]]*\]\s*=\s*(\{[\s\S]*\})\s*;?\s*$/)
  if (!match) throw new Error('unrecognised client-reference manifest')
  return JSON.parse(match[1])
}

const normalize = (chunk) => chunk.replace(/^\/_next\//, '').replace(/^\/+/, '')

async function routeChunks(route) {
  const file = manifestPath(route)
  const manifest = parseManifest(await readFile(file, 'utf8'))

  const chunks = new Set()
  for (const mod of Object.values(manifest.clientModules ?? {})) {
    // `async: true` chunks are lazy — they are not part of first load.
    if (!mod || mod.async) continue
    for (const chunk of mod.chunks ?? []) chunks.add(normalize(chunk))
  }
  for (const files of Object.values(manifest.entryJSFiles ?? {})) {
    for (const chunk of files ?? []) chunks.add(normalize(chunk))
  }
  return chunks
}

const shared = await sharedChunks()
const failures = []
const rows = []

for (const [route, budgetKb] of Object.entries(BUDGETS_KB)) {
  let chunks
  try {
    chunks = await routeChunks(route)
  } catch (error) {
    failures.push(`${route}: could not read its build manifest (${error.message})`)
    continue
  }

  for (const chunk of shared) chunks.add(normalize(chunk))

  let total = 0
  let missing = 0
  for (const chunk of chunks) {
    const size = await gzipSize(chunk)
    if (size === 0) missing += 1
    total += size
  }

  const actualKb = kb(total)
  const over = actualKb > budgetKb
  if (over) failures.push(`${route} is ${actualKb} kB gzipped, over its ${budgetKb} kB budget`)
  if (missing > 0)
    failures.push(`${route}: ${missing} chunk(s) listed in the manifest were not found on disk`)

  rows.push({ route, actualKb, budgetKb, over, files: chunks.size })
}

const width = Math.max(...rows.map((row) => row.route.length), 5)
for (const row of rows) {
  const mark = row.over ? '✗' : '✓'
  console.log(
    `${mark} ${row.route.padEnd(width)}  ${String(row.actualKb).padStart(6)} kB gz  (budget ${row.budgetKb} kB, ${row.files} files)`
  )
}

if (rows.length === 0) {
  console.error(`Could not read any build manifest under ${NEXT_DIR}. Run \`npm run build\` first.`)
  process.exit(1)
}

if (failures.length > 0) {
  console.error('\nBundle budget failed:')
  for (const failure of failures) console.error(`  - ${failure}`)
  process.exit(1)
}

console.log('\nAll routes within their JS budget.')
