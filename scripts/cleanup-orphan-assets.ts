import { prisma } from '../src/lib/prisma'
import { cleanupOrphanAssets } from '../src/lib/asset-cleanup'

async function main() {
  const { scanned, removed } = await cleanupOrphanAssets()
  console.info(`Scanned ${scanned} aged asset(s); removed ${removed} orphan(s).`)
}

main()
  .catch((error) => {
    console.error('Asset cleanup failed', error)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
