import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()
const templates = await prisma.template.findMany({ select: { name: true, data: true } })
const rows = templates.map(template => {
  const pages = Array.isArray(template.data) ? [{ path: '/', nodes: template.data }] : template.data.pages
  const home = pages.find(page => page.path === '/')
  const flattened = pages.flatMap(page => page.nodes)
  return {
    name: template.name,
    pageCount: pages.length,
    hasContactPage: pages.some(page => page.path === '/contact' && page.nodes.some(node => node.type === 'contact')),
    hasNavigationOnEveryPage: pages.every(page => page.nodes.some(node => node.type === 'navbar')),
    accent: pages[0]?.nodes.find(node => node.type === 'navbar')?.props?.accentColor,
    heroLayout: home?.nodes.find(node => node.type === 'hero')?.props?.heroLayout,
    proofBlocks: flattened.filter(node => ['stats', 'testimonials', 'quote', 'logos', 'team'].includes(node.type)).length,
    pricingBlocks: flattened.filter(node => node.type === 'pricing').length,
    faqBlocks: flattened.filter(node => node.type === 'faq').length,
    deadEmailLinks: flattened.filter(node => String(node.props?.href ?? '').startsWith('mailto:') && String(node.props?.href ?? '').endsWith('.example')).length
  }
})
console.log(JSON.stringify({
  templates: rows.length,
  withContactPage: rows.filter(row => row.hasContactPage).length,
  withNavigationOnEveryPage: rows.filter(row => row.hasNavigationOnEveryPage).length,
  pageCountRange: [Math.min(...rows.map(row => row.pageCount)), Math.max(...rows.map(row => row.pageCount))],
  distinctAccents: new Set(rows.map(row => row.accent)).size,
  heroLayouts: Object.fromEntries([...new Set(rows.map(row => row.heroLayout))].map(layout => [layout, rows.filter(row => row.heroLayout === layout).length])),
  templatesWithProofBlocks: rows.filter(row => row.proofBlocks > 0).length,
  templatesWithPricing: rows.filter(row => row.pricingBlocks > 0).length,
  templatesWithFaq: rows.filter(row => row.faqBlocks > 0).length,
  deadEmailLinks: rows.reduce((sum, row) => sum + row.deadEmailLinks, 0),
  gaps: rows.filter(row => !row.hasContactPage || !row.hasNavigationOnEveryPage)
}, null, 2))
await prisma.$disconnect()
