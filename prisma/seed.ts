import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'
import { FREE_BLOCK_TYPES } from '../src/components/builder/types'
import { PASSWORD_HASH_ROUNDS } from '../src/lib/validation'

const prisma = new PrismaClient()

/** Free blocks plus the premium extras unlocked by each tier. */
const BASIC_FEATURES = FREE_BLOCK_TYPES
const PRO_FEATURES = [...BASIC_FEATURES, 'quote', 'video']
const ENTERPRISE_FEATURES = [...PRO_FEATURES, 'hero']

const PLANS = [
  { name: 'Basic', priceCents: 0, features: BASIC_FEATURES },
  { name: 'Pro', priceCents: 2900, features: PRO_FEATURES },
  { name: 'Enterprise', priceCents: 9900, features: ENTERPRISE_FEATURES }
]

/** Every tier sees the starter templates; higher tiers also see their own. */
const ALL_PLANS = ['Basic', 'Pro', 'Enterprise']
const PRO_PLANS = ['Pro', 'Enterprise']
const ENTERPRISE_PLANS = ['Enterprise']

type SeedNode = { id: string; type: string; props: Record<string, string | string[]> }
type SeedTemplate = { name: string; category: string; plans: string[]; data: SeedNode[] }

const TEMPLATES: SeedTemplate[] = [
  {
    name: 'Starter Landing',
    category: 'Landing',
    plans: ALL_PLANS,
    data: [
      {
        id: 'heading-1',
        type: 'heading',
        props: { content: 'Launch your idea faster', level: 'h1' }
      },
      {
        id: 'text-1',
        type: 'text',
        props: {
          content:
            'A clean starting point for your next project. Swap the copy, add your own blocks, and publish in minutes.'
        }
      },
      { id: 'button-1', type: 'button', props: { label: 'Get started', href: '' } },
      {
        id: 'image-1',
        type: 'image',
        props: { src: '/placeholder.svg', alt: 'Product screenshot' }
      },
      { id: 'divider-1', type: 'divider', props: {} },
      { id: 'heading-2', type: 'heading', props: { content: 'Why teams choose us', level: 'h2' } },
      {
        id: 'list-1',
        type: 'list',
        props: { items: ['Set up in minutes', 'No code required', 'Publish to your own URL'] }
      },
      { id: 'spacer-1', type: 'spacer', props: { size: 'md' } }
    ]
  },
  {
    name: 'Personal Portfolio',
    category: 'Portfolio',
    plans: ALL_PLANS,
    data: [
      {
        id: 'heading-1',
        type: 'heading',
        props: { content: 'Alex Rivera — Product Designer', level: 'h1' }
      },
      {
        id: 'text-1',
        type: 'text',
        props: { content: 'I design calm, usable interfaces for ambitious teams.' }
      },
      {
        id: 'image-1',
        type: 'image',
        props: { src: '/placeholder.svg', alt: 'Portrait' }
      },
      { id: 'divider-1', type: 'divider', props: {} },
      { id: 'heading-2', type: 'heading', props: { content: 'Selected work', level: 'h2' } },
      {
        id: 'list-1',
        type: 'list',
        props: {
          items: ['Atlas banking app', 'Northwind design system', 'Pulse analytics dashboard']
        }
      },
      { id: 'button-1', type: 'button', props: { label: 'Get in touch', href: '' } }
    ]
  },
  {
    name: 'Simple Blog Post',
    category: 'Blog',
    plans: ALL_PLANS,
    data: [
      {
        id: 'heading-1',
        type: 'heading',
        props: { content: 'How we cut page load time in half', level: 'h1' }
      },
      {
        id: 'text-1',
        type: 'text',
        props: {
          content:
            'Performance is a feature. Here is the short version of what actually moved the needle.'
        }
      },
      { id: 'divider-1', type: 'divider', props: {} },
      {
        id: 'heading-2',
        type: 'heading',
        props: { content: 'Three changes that mattered', level: 'h2' }
      },
      {
        id: 'list-1',
        type: 'list',
        props: { items: ['Ship less JavaScript', 'Cache at the edge', 'Measure what users feel'] }
      },
      {
        id: 'text-2',
        type: 'text',
        props: {
          content: 'None of this is exotic. It is just discipline applied consistently.'
        }
      }
    ]
  },
  {
    name: 'SaaS Product',
    category: 'Product',
    plans: PRO_PLANS,
    data: [
      {
        id: 'hero-1',
        type: 'hero',
        props: {
          content: 'The operating system for your team',
          subtitle: 'Plan, build and ship together — all in one place.',
          label: 'Start free trial',
          href: ''
        }
      },
      {
        id: 'list-1',
        type: 'list',
        props: { items: ['Unlimited projects', 'Real-time collaboration', 'SSO and audit logs'] }
      },
      {
        id: 'quote-1',
        type: 'quote',
        props: {
          content: 'We replaced four tools with one and shipped faster within a week.',
          author: 'Dana Okafor, VP Engineering'
        }
      },
      { id: 'button-1', type: 'button', props: { label: 'Book a demo', href: '' } },
      {
        id: 'image-1',
        type: 'image',
        props: { src: '/placeholder.svg', alt: 'Dashboard preview' }
      }
    ]
  },
  {
    name: 'Consultant Business',
    category: 'Business',
    plans: PRO_PLANS,
    data: [
      {
        id: 'heading-1',
        type: 'heading',
        props: { content: 'Strategy consulting for growing teams', level: 'h1' }
      },
      {
        id: 'text-1',
        type: 'text',
        props: {
          content: 'We help founders turn messy problems into a clear, sequenced plan.'
        }
      },
      {
        id: 'quote-1',
        type: 'quote',
        props: {
          content: 'They gave us the clarity to double down on the right thing.',
          author: 'Priya Nair, Founder'
        }
      },
      { id: 'divider-1', type: 'divider', props: {} },
      { id: 'heading-2', type: 'heading', props: { content: 'How we engage', level: 'h2' } },
      {
        id: 'list-1',
        type: 'list',
        props: { items: ['Discovery workshop', 'Roadmap and metrics', 'Ongoing advisory'] }
      },
      { id: 'button-1', type: 'button', props: { label: 'Request a proposal', href: '' } }
    ]
  },
  {
    name: 'Conference Event',
    category: 'Event',
    plans: ENTERPRISE_PLANS,
    data: [
      {
        id: 'hero-1',
        type: 'hero',
        props: {
          content: 'Summit 2026 — Build what is next',
          subtitle: 'Two days of talks, workshops and connection.',
          label: 'Register now',
          href: ''
        }
      },
      {
        id: 'video-1',
        type: 'video',
        props: { src: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', alt: 'Highlights talk' }
      },
      { id: 'heading-1', type: 'heading', props: { content: 'Speakers', level: 'h2' } },
      {
        id: 'list-1',
        type: 'list',
        props: {
          items: [
            'Ada Lovelace — Keynote',
            'Alan Kay — The future of interfaces',
            'Grace Hopper — Scaling teams'
          ]
        }
      },
      { id: 'button-1', type: 'button', props: { label: 'View the agenda', href: '' } }
    ]
  }
]

async function main() {
  const email = 'test@example.com'
  const passwordHash = await bcrypt.hash('password', PASSWORD_HASH_ROUNDS)
  await prisma.user.upsert({
    where: { email },
    update: { emailVerified: new Date() },
    create: { email, passwordHash, emailVerified: new Date() }
  })

  // Plans unlock a growing set of block types: Basic is free, Pro adds quote
  // and video, Enterprise adds the hero block.
  for (const plan of PLANS) {
    await prisma.subscriptionPlan.upsert({
      where: { name: plan.name },
      update: { priceCents: plan.priceCents, features: plan.features },
      create: plan
    })
  }

  // The template library. Each template connects to the plans that can use it,
  // so a Basic user sees the starter set while Enterprise sees everything.
  for (const template of TEMPLATES) {
    const planNames = template.plans.map((name) => ({ name }))
    await prisma.template.upsert({
      where: { name: template.name },
      update: {
        category: template.category,
        data: template.data,
        plans: { set: planNames }
      },
      create: {
        name: template.name,
        category: template.category,
        data: template.data,
        plans: { connect: planNames }
      }
    })
  }
}

main()
  .catch((error) => {
    console.error('Seed failed', error)
    process.exitCode = 1
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
