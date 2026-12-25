import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()
const templates = await prisma.template.findMany({ orderBy: [{ category: 'asc' }, { name: 'asc' }] })
const rows = templates.map(template => {
  const pages = Array.isArray(template.data) ? [{ path: '/', nodes: template.data }] : template.data.pages
  return {
    name: template.name,
    category: template.category,
    pages: pages.map(page => ({
      path: page.path,
      blocks: page.nodes.map(node => node.type),
      headings: page.nodes.filter(node => ['hero', 'heading', 'features', 'steps', 'cta'].includes(node.type)).map(node => node.props?.content).filter(Boolean)
    }))
  }
})
console.log(JSON.stringify({ templateCount: templates.length, rows }, null, 2))
await prisma.$disconnect()
