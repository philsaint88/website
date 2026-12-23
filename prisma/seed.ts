import { readFileSync } from 'node:fs'
import path from 'node:path'
import { PrismaClient } from '@prisma/client'
import bcrypt from 'bcryptjs'
import { FREE_BLOCK_TYPES } from '../src/components/builder/types'
import { PASSWORD_HASH_ROUNDS } from '../src/lib/validation'

const prisma = new PrismaClient()

/** Free blocks plus the premium extras unlocked by each tier. */
const BASIC_FEATURES = FREE_BLOCK_TYPES
const PRO_FEATURES = [
  ...BASIC_FEATURES,
  'features',
  'stats',
  'testimonials',
  'team',
  'steps',
  'split',
  'logos',
  'gallery',
  'pricing',
  'video'
]
const ENTERPRISE_FEATURES = [...PRO_FEATURES, 'faq']

const PLANS = [
  { name: 'Basic', priceCents: 0, features: BASIC_FEATURES },
  { name: 'Pro', priceCents: 2900, features: PRO_FEATURES },
  { name: 'Enterprise', priceCents: 9900, features: ENTERPRISE_FEATURES }
]

/** Every tier sees the starter templates; higher tiers also see their own. */
const ALL_PLANS = ['Basic', 'Pro', 'Enterprise']
const PRO_PLANS = ['Pro', 'Enterprise']
const ENTERPRISE_PLANS = ['Enterprise']

type SeedEntry = { title?: string; meta?: string; body?: string; points?: string[] }
type SeedProps = { [key: string]: string | string[] | SeedEntry[] }
type SeedNode = { id: string; type: string; props: SeedProps }
type SeedPage = { path: string; title: string; nodes: SeedNode[] }
type SeedData = SeedNode[] | { pages: SeedPage[] }
type SeedTemplate = { name: string; category: string; plans: string[]; data: SeedData }

const TEMPLATES: SeedTemplate[] = [
  {
    name: 'Freelance Portfolio',
    category: 'Portfolio',
    plans: ALL_PLANS,
    data: [
      {
        id: 'nav',
        type: 'navbar',
        props: {
          content: 'Mara Chen',
          items: ['Work | #work', 'About | #about', 'Contact | mailto:hello@marachen.example'],
          label: 'Book a call',
          href: 'mailto:hello@marachen.example'
        }
      },
      {
        id: 'hero',
        type: 'hero',
        props: {
          eyebrow: 'Product designer · London',
          content: 'Interfaces that make complex products feel obvious',
          subtitle:
            'I help fintech and health teams turn messy workflows into calm, trustworthy product experiences.',
          label: 'See selected work',
          href: '#work',
          align: 'left'
        }
      },
      {
        id: 'portrait',
        type: 'image',
        props: { src: '/templates/portrait.svg', alt: 'Portrait of Mara Chen' }
      },
      {
        id: 'work-heading',
        type: 'heading',
        props: { content: 'Selected work', level: 'h2', align: 'left' }
      },
      {
        id: 'work-list',
        type: 'list',
        props: {
          items: [
            'Atlas — rebuilt onboarding, lifting activation by 38%',
            'Northwind — a design system used by 40+ engineers',
            'Pulse — analytics dashboard for 12,000 clinicians'
          ]
        }
      },
      {
        id: 'quote',
        type: 'quote',
        props: {
          content:
            'Mara brought clarity to a product we had been circling for a year. Our team still uses her principles daily.',
          author: 'Jonah Patel, Head of Product at Atlas'
        }
      },
      {
        id: 'cta',
        type: 'cta',
        props: {
          eyebrow: 'Available for projects',
          content: 'Have a product that needs a sharper story?',
          subtitle: 'Currently taking on one project for Q1.',
          label: 'Start a conversation',
          href: 'mailto:hello@marachen.example',
          align: 'center'
        }
      },
      {
        id: 'footer',
        type: 'footer',
        props: {
          content: 'Mara Chen',
          subtitle: 'Product design for fintech and health teams.',
          items: ['Work | #work', 'LinkedIn | https://www.linkedin.com'],
          alt: '© 2026 Mara Chen. All rights reserved.'
        }
      }
    ]
  },
  {
    name: 'Neighbourhood Bakery',
    category: 'Local',
    plans: ALL_PLANS,
    data: [
      {
        id: 'nav',
        type: 'navbar',
        props: {
          content: 'Harbour Bakery',
          items: ['Menu | #menu', 'Our story | #story', 'Visit | #visit'],
          label: 'Order ahead',
          href: 'mailto:orders@harbourbakery.example'
        }
      },
      {
        id: 'hero',
        type: 'hero',
        props: {
          eyebrow: 'Open daily · 7am to 6pm',
          content: 'Fresh coffee, baked every morning on Harbour Street',
          subtitle:
            'Slow-fermented sourdough, seasonal pastries and single-origin espresso — made by hand in small batches.',
          label: 'View today’s menu',
          href: '#menu',
          align: 'center'
        }
      },
      {
        id: 'cafe',
        type: 'image',
        props: { src: '/templates/cafe.svg', alt: 'Harbour Bakery counter with fresh pastries' }
      },
      {
        id: 'menu-heading',
        type: 'heading',
        props: { content: 'Made fresh every morning', level: 'h2', align: 'left' }
      },
      {
        id: 'menu-list',
        type: 'list',
        props: {
          items: [
            'Country sourdough and seeded rye, baked before sunrise',
            'Seasonal pastries: cardamom buns, almond croissants, lemon tarts',
            'Single-origin espresso and filter coffee roasted twelve minutes away'
          ]
        }
      },
      {
        id: 'story-quote',
        type: 'quote',
        props: {
          content: 'The kind of neighbourhood spot you plan your morning around.',
          author: 'Hannah R., regular since 2022'
        }
      },
      {
        id: 'cta',
        type: 'cta',
        props: {
          content: 'Find us on Harbour Street',
          subtitle: '14 Harbour Street · two minutes from the station · walk-ins welcome.',
          label: 'Get directions',
          href: 'https://maps.google.com',
          align: 'center'
        }
      },
      {
        id: 'footer',
        type: 'footer',
        props: {
          content: 'Harbour Bakery',
          subtitle: 'A neighbourhood coffee bar and bakery in the old harbour quarter.',
          items: ['Menu | #menu', 'Instagram | https://www.instagram.com'],
          alt: '© 2026 Harbour Bakery. 14 Harbour Street.'
        }
      }
    ]
  },
  {
    name: 'Field Notes Journal',
    category: 'Editorial',
    plans: ALL_PLANS,
    data: [
      {
        id: 'nav',
        type: 'navbar',
        props: {
          content: 'Field Notes',
          items: ['Latest | #latest', 'Archive | #archive', 'About | #about'],
          label: 'Subscribe',
          href: 'mailto:subscribe@fieldnotes.example'
        }
      },
      {
        id: 'hero',
        type: 'hero',
        props: {
          eyebrow: 'Issue 14 · Product craft',
          content: 'A quieter take on building software',
          subtitle:
            'Essays on interface craft, team habits and the small decisions that make digital products feel considered.',
          label: 'Read the latest issue',
          href: '#latest',
          align: 'left'
        }
      },
      {
        id: 'cover',
        type: 'image',
        props: { src: '/templates/journal.svg', alt: 'An open magazine on a writing desk' }
      },
      {
        id: 'latest-heading',
        type: 'heading',
        props: { content: 'In this issue', level: 'h2', align: 'left' }
      },
      {
        id: 'latest-text',
        type: 'text',
        props: {
          content:
            'We spent a month inside three product teams asking how they decide what not to build. The answer, again and again, was taste — backed by discipline.',
          align: 'left'
        }
      },
      {
        id: 'latest-items',
        type: 'list',
        props: {
          items: [
            'The cost of one more setting — why defaults are your product',
            'Design reviews that ship: a 25-minute format teams keep',
            'Writing as a design tool: how clear copy shortens every review'
          ]
        }
      },
      {
        id: 'quote',
        type: 'quote',
        props: {
          content: 'Field Notes is the only newsletter I read the week it arrives.',
          author: 'Tess Nolan, Staff Designer at Northwind'
        }
      },
      {
        id: 'cta',
        type: 'cta',
        props: {
          content: 'One considered essay, every other Thursday',
          subtitle: 'No growth hacks. No link dumps. Unsubscribe whenever.',
          label: 'Join the list',
          href: 'mailto:subscribe@fieldnotes.example',
          align: 'center'
        }
      },
      {
        id: 'footer',
        type: 'footer',
        props: {
          content: 'Field Notes',
          subtitle: 'Essays on product craft, published every other Thursday.',
          items: ['Archive | #archive', 'About | #about'],
          alt: '© 2026 Field Notes. Written by humans.'
        }
      }
    ]
  },
  {
    name: 'Northstar Analytics',
    category: 'SaaS',
    plans: PRO_PLANS,
    data: [
      {
        id: 'nav',
        type: 'navbar',
        props: {
          content: 'Northstar',
          items: ['Product | #product', 'Pricing | #pricing', 'Customers | #customers'],
          label: 'Start free',
          href: '#pricing'
        }
      },
      {
        id: 'hero',
        type: 'hero',
        props: {
          eyebrow: 'Operations analytics for finance teams',
          content: 'Close the books in hours, not weeks',
          subtitle:
            'Northstar connects the tools your team already uses and turns scattered numbers into a live view of revenue, spend and forecast.',
          label: 'Start free trial',
          href: '#pricing',
          align: 'center'
        }
      },
      {
        id: 'logos',
        type: 'logos',
        props: {
          content: 'Trusted by finance teams at',
          entries: [
            { title: 'Arc' },
            { title: 'Northwind' },
            { title: 'Ledger' },
            { title: 'Fathom' },
            { title: 'Beacon' }
          ]
        }
      },
      {
        id: 'split',
        type: 'split',
        props: {
          eyebrow: 'One source of truth',
          content: 'Every metric reconciled, every morning',
          subtitle:
            'No more exporting CSVs into a fragile spreadsheet. Northstar keeps your books and your board deck in sync automatically.',
          items: [
            'Live revenue and burn dashboards',
            'Automated monthly close checklist',
            'Audit trail on every adjustment'
          ],
          label: 'See how it works',
          href: '#product',
          src: '/templates/saas-dashboard.svg',
          alt: 'Northstar analytics dashboard',
          mediaSide: 'left'
        }
      },
      {
        id: 'stats',
        type: 'stats',
        props: {
          entries: [
            { title: '6 days', body: 'Faster monthly close' },
            { title: '4,200+', body: 'Finance teams onboard' },
            { title: '99.99%', body: 'Uptime SLA' }
          ]
        }
      },
      {
        id: 'features',
        type: 'features',
        props: {
          eyebrow: 'Platform',
          content: 'Built for the way finance teams actually work',
          subtitle: 'Replace brittle spreadsheets with workflows your whole company can trust.',
          entries: [
            {
              title: 'Reconcile in minutes',
              body: 'Match bank, ledger and billing data automatically with clear exception queues.'
            },
            {
              title: 'Forecast with confidence',
              body: 'Driver-based models update live as actuals land, so plans never go stale.'
            },
            {
              title: 'Close with an audit trail',
              body: 'Every change is versioned and attributed — ready for your auditors.'
            }
          ]
        }
      },
      {
        id: 'quote',
        type: 'quote',
        props: {
          content:
            'We replaced three spreadsheets and a weekend of manual work with Northstar. The board deck now builds itself.',
          author: 'Dana Okafor, VP Finance at Arc',
          tone: 'muted'
        }
      },
      {
        id: 'pricing',
        type: 'pricing',
        props: {
          eyebrow: 'Pricing',
          content: 'Plans that grow with your finance team',
          subtitle: 'Start free. Upgrade when you need automation and controls.',
          entries: [
            {
              title: 'Starter',
              meta: '$0/mo',
              body: 'For founders and solo operators',
              points: ['1 entity', 'Core dashboards', '3 data connections']
            },
            {
              title: 'Scale',
              meta: '$49/mo',
              body: 'For growing finance teams',
              points: [
                'Unlimited entities',
                'Automated close workflows',
                'Forecast models & scenarios',
                'Audit trail and approvals'
              ]
            },
            {
              title: 'Enterprise',
              meta: 'Custom',
              body: 'For companies with complex controls',
              points: ['SSO & SCIM', 'Custom roles & audit exports', 'Dedicated success manager']
            }
          ],
          label: 'Start free trial',
          href: '#pricing'
        }
      },
      {
        id: 'cta',
        type: 'cta',
        props: {
          eyebrow: 'Get started',
          content: 'See your numbers clearly this month',
          subtitle: 'Connect your first data source in under ten minutes.',
          label: 'Start free trial',
          href: '#pricing',
          align: 'center'
        }
      },
      {
        id: 'footer',
        type: 'footer',
        props: {
          content: 'Northstar',
          subtitle: 'Operations analytics for modern finance teams.',
          items: ['Product | #product', 'Pricing | #pricing', 'Security | #security'],
          alt: '© 2026 Northstar Labs, Inc. All rights reserved.'
        }
      }
    ]
  },
  {
    name: 'Atelier North',
    category: 'Agency',
    plans: PRO_PLANS,
    data: [
      {
        id: 'nav',
        type: 'navbar',
        props: {
          content: 'Atelier North',
          items: ['Work | #work', 'Services | #services', 'Studio | #studio'],
          label: 'Start a project',
          href: 'mailto:studio@ateliernorth.example'
        }
      },
      {
        id: 'hero',
        type: 'hero',
        props: {
          eyebrow: 'Brand and digital studio · Copenhagen',
          content: 'Brands that feel inevitable',
          subtitle:
            'We partner with ambitious founders to shape identity, product and launch — from first story to shipped site.',
          label: 'See our work',
          href: '#work',
          align: 'left'
        }
      },
      {
        id: 'logos',
        type: 'logos',
        props: {
          content: 'Selected clients',
          entries: [
            { title: 'Arc' },
            { title: 'Harbour' },
            { title: 'Ledger' },
            { title: 'Lumen' },
            { title: 'Northwind' }
          ]
        }
      },
      {
        id: 'features',
        type: 'features',
        props: {
          eyebrow: 'Services',
          content: 'Senior team, focused engagements',
          subtitle: 'One small team from kickoff to launch — no handoffs to juniors.',
          entries: [
            {
              title: 'Brand identity',
              body: 'Positioning, naming, visual systems and voice that scale across every touchpoint.'
            },
            {
              title: 'Product design',
              body: 'Research-led UX and interface craft for web and mobile products.'
            },
            {
              title: 'Web engineering',
              body: 'Fast, accessible marketing sites built to last and easy to evolve.'
            }
          ]
        }
      },
      {
        id: 'split',
        type: 'split',
        props: {
          eyebrow: 'The studio',
          content: 'A process built for clarity, not theatre',
          subtitle:
            'Short, senior-led sprints with weekly working sessions. You see real work early and often, never a big reveal.',
          items: [
            'Two-week discovery sprint',
            'Weekly reviews with the whole team',
            'Launch-ready assets and guidelines'
          ],
          label: 'How we work',
          href: '#studio',
          src: '/templates/studio-brand.svg',
          alt: 'Atelier North brand system board',
          mediaSide: 'right'
        }
      },
      {
        id: 'gallery',
        type: 'gallery',
        props: {
          content: 'Selected work',
          subtitle: 'A few recent launches across finance, hospitality and product.',
          items: [
            '/templates/studio-brand.svg',
            '/templates/saas-dashboard.svg',
            '/templates/journal.svg'
          ]
        }
      },
      {
        id: 'stats',
        type: 'stats',
        props: {
          entries: [
            { title: '48', body: 'Products launched' },
            { title: '9 yrs', body: 'Independent studio' },
            { title: '4.9/5', body: 'Client rating' }
          ]
        }
      },
      {
        id: 'quote',
        type: 'quote',
        props: {
          content:
            'They turned a vague ambition into a brand our customers remember — and delivered it a week early.',
          author: 'Maya Chen, Founder at Harbour',
          tone: 'muted'
        }
      },
      {
        id: 'cta',
        type: 'cta',
        props: {
          eyebrow: 'Next intake · March',
          content: 'Have a launch on the horizon?',
          subtitle: 'Tell us where you are headed and we will help you get there.',
          label: 'Book an intro call',
          href: 'mailto:studio@ateliernorth.example',
          align: 'center'
        }
      },
      {
        id: 'footer',
        type: 'footer',
        props: {
          content: 'Atelier North',
          subtitle: 'Brand and digital studio in Copenhagen.',
          items: ['Work | #work', 'Services | #services', 'Instagram | https://www.instagram.com'],
          alt: '© 2026 Atelier North ApS.'
        }
      }
    ]
  },
  {
    name: 'Ledgerly Product Launch',
    category: 'Product',
    plans: PRO_PLANS,
    data: [
      {
        id: 'nav',
        type: 'navbar',
        props: {
          content: 'Ledgerly',
          items: ['Features | #features', 'Pricing | #pricing', 'Support | #faq'],
          label: 'Join waitlist',
          href: '#pricing'
        }
      },
      {
        id: 'hero',
        type: 'hero',
        props: {
          eyebrow: 'New · Private beta',
          content: 'The inbox that clears itself',
          subtitle:
            'Ledgerly triages, summarises and drafts replies so your team can spend its mornings on real work.',
          label: 'Join the waitlist',
          href: '#pricing',
          align: 'center'
        }
      },
      {
        id: 'hero-image',
        type: 'image',
        props: { src: '/templates/launch-product.svg', alt: 'Ledgerly app interface' }
      },
      {
        id: 'features',
        type: 'features',
        props: {
          eyebrow: 'Why Ledgerly',
          content: 'Built for teams who live in email',
          entries: [
            {
              title: 'Auto triage',
              body: 'Important conversations surface first, sorted by project and urgency.'
            },
            {
              title: 'One-line summaries',
              body: 'Skip the thread and get the decision, with sources one click away.'
            },
            {
              title: 'Shared drafts',
              body: 'Write replies together in real time, then send from your own address.'
            }
          ]
        }
      },
      {
        id: 'split',
        type: 'split',
        props: {
          eyebrow: 'On every device',
          content: 'A calm inbox that follows you',
          subtitle:
            'Triage on the train, approve drafts from your desk. Every change syncs instantly across web, desktop and mobile.',
          items: [
            'Smart notifications you can actually trust',
            'Offline search across every thread',
            'Keyboard-first workflows'
          ],
          label: 'See the mobile app',
          href: '#features',
          src: '/templates/mobile-app.svg',
          alt: 'Ledgerly mobile app screens',
          mediaSide: 'left'
        }
      },
      {
        id: 'stats',
        type: 'stats',
        props: {
          entries: [
            { title: '2.4h', body: 'Saved per person weekly' },
            { title: '98%', body: 'Triage accuracy' },
            { title: '10k+', body: 'Early members' }
          ]
        }
      },
      {
        id: 'quote',
        type: 'quote',
        props: {
          content:
            'Ledgerly gave us back our mornings. Inbox zero finally feels less like a slogan and more like a default.',
          author: 'Samir Rao, COO at Fathom',
          tone: 'muted'
        }
      },
      {
        id: 'pricing',
        type: 'pricing',
        props: {
          eyebrow: 'Early access',
          content: 'Founding member pricing',
          subtitle: 'Lock in launch pricing for the lifetime of your workspace.',
          entries: [
            {
              title: 'Solo',
              meta: '$9/mo',
              body: 'For individual founders',
              points: ['1 inbox', 'Smart triage', 'Weekly summary']
            },
            {
              title: 'Team',
              meta: '$24/mo',
              body: 'For small teams',
              points: ['Shared inboxes', 'Draft collaboration', 'Priority onboarding']
            },
            {
              title: 'Business',
              meta: 'Custom',
              body: 'For larger organisations',
              points: ['SSO & SCIM', 'Custom retention', 'Dedicated support']
            }
          ],
          label: 'Join the waitlist',
          href: '#pricing'
        }
      },
      {
        id: 'cta',
        type: 'cta',
        props: {
          eyebrow: 'Private beta',
          content: 'Be first in the inbox',
          subtitle: 'Join the waitlist and get your first month free.',
          label: 'Join the waitlist',
          href: 'mailto:hello@ledgerly.example',
          align: 'center'
        }
      },
      {
        id: 'footer',
        type: 'footer',
        props: {
          content: 'Ledgerly',
          subtitle: 'The inbox that clears itself.',
          items: ['Features | #features', 'Pricing | #pricing', 'Privacy | #privacy'],
          alt: '© 2026 Ledgerly Labs. All rights reserved.'
        }
      }
    ]
  },
  {
    name: 'Summit Design Week',
    category: 'Event',
    plans: PRO_PLANS,
    data: [
      {
        id: 'nav',
        type: 'navbar',
        props: {
          content: 'Summit',
          items: ['Programme | #programme', 'Speakers | #speakers', 'Tickets | #tickets'],
          label: 'Get tickets',
          href: '#tickets'
        }
      },
      {
        id: 'hero',
        type: 'hero',
        props: {
          eyebrow: '12–14 May 2026 · Lisbon',
          content: 'Three days of craft, systems and shipping',
          subtitle:
            'Workshops, talks and honest conversations with the people building the products you use every day.',
          label: 'Get tickets',
          href: '#tickets',
          align: 'center'
        }
      },
      {
        id: 'stage',
        type: 'image',
        props: { src: '/templates/summit-stage.svg', alt: 'Summit main stage' }
      },
      {
        id: 'stats',
        type: 'stats',
        props: {
          entries: [
            { title: '32', body: 'Talks & workshops' },
            { title: '1,200', body: 'Designers & engineers' },
            { title: '3 days', body: 'Lisbon waterfront' }
          ]
        }
      },
      {
        id: 'features',
        type: 'features',
        props: {
          eyebrow: 'Why attend',
          content: 'Built for practitioners, not sales pitches',
          entries: [
            {
              title: 'Hands-on workshops',
              body: 'Small-group sessions on design systems, accessibility and front-end craft.'
            },
            {
              title: 'Honest case studies',
              body: 'What worked, what failed, and the numbers behind both.'
            },
            {
              title: 'Unhurried networking',
              body: 'Long lunches, evening meetups and a quiet lounge for real conversations.'
            }
          ]
        }
      },
      {
        id: 'video',
        type: 'video',
        props: {
          src: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
          alt: 'Highlights from Summit 2025'
        }
      },
      {
        id: 'pricing',
        type: 'pricing',
        props: {
          eyebrow: 'Tickets',
          content: 'Pick your pass',
          subtitle: 'Early-bird pricing ends 1 March. All passes include lunches and recordings.',
          entries: [
            {
              title: 'Community',
              meta: '€249',
              body: 'Talks and evening events',
              points: ['All main-stage talks', 'Evening meetups', 'Session recordings']
            },
            {
              title: 'Full pass',
              meta: '€549',
              body: 'The complete three-day experience',
              points: [
                'Everything in Community',
                'Two hands-on workshops',
                'Lunch & coffee daily',
                'Speaker dinner ballot'
              ]
            },
            {
              title: 'Team',
              meta: '€1,990',
              body: 'For teams of four',
              points: ['Four Full passes', 'Reserved team table', 'Private Q&A with speakers']
            }
          ],
          label: 'Buy ticket',
          href: '#tickets'
        }
      },
      {
        id: 'cta',
        type: 'cta',
        props: {
          eyebrow: 'See you in Lisbon',
          content: 'Join 1,200 people who care about the details',
          subtitle: 'Early-bird tickets are available while they last.',
          label: 'Get tickets',
          href: '#tickets',
          align: 'center'
        }
      },
      {
        id: 'footer',
        type: 'footer',
        props: {
          content: 'Summit Design Week',
          subtitle: '12–14 May 2026 · Lisbon waterfront.',
          items: [
            'Programme | #programme',
            'Code of conduct | #coc',
            'Contact | mailto:hello@summit.example'
          ],
          alt: '© 2026 Summit Design Week. All rights reserved.'
        }
      }
    ]
  },
  {
    name: 'Community Parks Trust',
    category: 'Nonprofit',
    plans: ENTERPRISE_PLANS,
    data: [
      {
        id: 'nav',
        type: 'navbar',
        props: {
          content: 'Parks Trust',
          items: ['Our work | #work', 'Get involved | #involved', 'Donate | #support'],
          label: 'Volunteer',
          href: '#involved'
        }
      },
      {
        id: 'hero',
        type: 'hero',
        props: {
          eyebrow: 'Neighbourhood green spaces',
          content: 'Clean parks, stronger neighbourhoods',
          subtitle:
            'Volunteer-led work to restore and care for green spaces across the city — one Saturday at a time.',
          label: 'Volunteer with us',
          href: '#involved',
          align: 'center'
        }
      },
      {
        id: 'stats',
        type: 'stats',
        props: {
          entries: [
            { title: '14', body: 'Parks restored' },
            { title: '1,200', body: 'Active volunteers' },
            { title: '8,000', body: 'Trees planted' }
          ]
        }
      },
      {
        id: 'split',
        type: 'split',
        props: {
          eyebrow: 'Our work',
          content: 'Small teams, visible change',
          subtitle:
            'Every month we pick a park, show up with tools and leave it better than we found it. No experience needed — we bring everything.',
          items: [
            'Monthly clean-ups and planting days',
            'Tool library and training for volunteers',
            'Youth conservation programme'
          ],
          label: 'See upcoming days',
          href: '#involved',
          src: '/templates/community.svg',
          alt: 'Volunteers restoring a neighbourhood park',
          mediaSide: 'left'
        }
      },
      {
        id: 'gallery',
        type: 'gallery',
        props: {
          content: 'Recent projects',
          subtitle: 'A year of Saturdays across the city.',
          items: ['/templates/community.svg', '/templates/strategy.svg', '/templates/journal.svg']
        }
      },
      {
        id: 'quote',
        type: 'quote',
        props: {
          content:
            'I moved here two years ago and the park at the end of my road now feels like the heart of the neighbourhood.',
          author: 'Rosa Martinez, volunteer since 2024',
          tone: 'muted'
        }
      },
      {
        id: 'pricing',
        type: 'pricing',
        props: {
          eyebrow: 'Support',
          content: 'Become a friend of the Trust',
          subtitle: 'Regular giving helps us plan planting seasons and keep tools stocked.',
          entries: [
            {
              title: 'Friend',
              meta: '£5/mo',
              body: 'For local residents',
              points: ['Monthly project update', 'Invite to planting days', 'Supporter badge']
            },
            {
              title: 'Patron',
              meta: '£15/mo',
              body: 'For regular volunteers',
              points: [
                'Everything in Friend',
                'Two trees planted each month',
                'Annual volunteer event'
              ]
            },
            {
              title: 'Partner',
              meta: 'Custom',
              body: 'For local businesses',
              points: ['Team volunteer days', 'Local partner listing', 'Quarterly impact report']
            }
          ],
          label: 'Support the Trust',
          href: '#support'
        }
      },
      {
        id: 'faq',
        type: 'faq',
        props: {
          content: 'Get involved',
          entries: [
            {
              title: 'Do I need experience?',
              body: 'No. Training and tools are provided on the day, and all ages are welcome.'
            },
            {
              title: 'Where do donations go?',
              body: '100% funds plants, tools and community events. Our accounts are published every quarter.'
            },
            {
              title: 'Can my company volunteer?',
              body: 'Yes — team days run on Thursdays and Fridays. Contact us to book a date.'
            }
          ]
        }
      },
      {
        id: 'cta',
        type: 'cta',
        props: {
          eyebrow: 'Next clean-up · Saturday 9am',
          content: 'Join the next clean-up',
          subtitle: 'All ages welcome. Gloves, tools and coffee provided.',
          label: 'Sign up',
          href: 'mailto:hello@parkstrust.example',
          align: 'center'
        }
      },
      {
        id: 'footer',
        type: 'footer',
        props: {
          content: 'Parks Trust',
          subtitle: 'A registered charity restoring green spaces across the city.',
          items: ['Our work | #work', 'Get involved | #involved', 'Charity number | #charity'],
          alt: '© 2026 Parks Trust. Registered charity 0123456.'
        }
      }
    ]
  },
  {
    name: 'Meridian Advisory',
    category: 'Consulting',
    plans: ENTERPRISE_PLANS,
    data: [
      {
        id: 'nav',
        type: 'navbar',
        props: {
          content: 'Meridian',
          items: ['Approach | #approach', 'Engagements | #engagements', 'About | #about'],
          label: 'Request a call',
          href: 'mailto:hello@meridian.example'
        }
      },
      {
        id: 'hero',
        type: 'hero',
        props: {
          eyebrow: 'Strategy advisory · Operating partners',
          content: 'Clarity for founders at the inflection point',
          subtitle:
            'We help leadership teams make the next big decision — pricing, market focus, operating model — and then help them ship it.',
          label: 'Request a call',
          href: 'mailto:hello@meridian.example',
          align: 'left'
        }
      },
      {
        id: 'stats',
        type: 'stats',
        props: {
          entries: [
            { title: '120+', body: 'Founders advised' },
            { title: '£4.2B', body: 'Revenue influenced' },
            { title: '12 yrs', body: 'Average partner experience' }
          ]
        }
      },
      {
        id: 'split',
        type: 'split',
        props: {
          eyebrow: 'Our approach',
          content: 'A clear answer in three weeks',
          subtitle:
            'No three-month decks. We embed with your team, pressure-test the options and leave you with a sequenced plan you can execute.',
          items: [
            'Two-week diagnostic and interviews',
            'Prioritised options with financial models',
            'Six-week implementation coaching'
          ],
          label: 'How an engagement works',
          href: '#engagements',
          src: '/templates/strategy.svg',
          alt: 'Strategy workshop planning board',
          mediaSide: 'right'
        }
      },
      {
        id: 'features',
        type: 'features',
        props: {
          eyebrow: 'Engagements',
          content: 'Where we help most',
          entries: [
            {
              title: 'Pricing & packaging',
              body: 'Find the model that matches the value you create and the market you serve.'
            },
            {
              title: 'Market focus',
              body: 'Choose the segments and story that compound, not the ones that merely convert.'
            },
            {
              title: 'Operating rhythm',
              body: 'Install a planning and review cadence your team can sustain without us.'
            }
          ]
        }
      },
      {
        id: 'quote',
        type: 'quote',
        props: {
          content:
            'They gave us the clarity to double down on the right thing. Revenue grew 64% in the following year.',
          author: 'Priya Nair, Founder at Northwind',
          tone: 'muted'
        }
      },
      {
        id: 'pricing',
        type: 'pricing',
        props: {
          eyebrow: 'Engagements',
          content: 'Simple, fixed-scope engagements',
          subtitle: 'Every engagement starts with a free 30-minute scoping call.',
          entries: [
            {
              title: 'Diagnostic',
              meta: '£4,500',
              body: 'Two-week focused review',
              points: ['Stakeholder interviews', 'Options memo', '90-minute readout']
            },
            {
              title: 'Sprint',
              meta: '£12,500',
              body: 'Four-week decision sprint',
              points: [
                'Everything in Diagnostic',
                'Financial model & scenarios',
                'Execution roadmap'
              ]
            },
            {
              title: 'Partner',
              meta: 'From £6,000/mo',
              body: 'Ongoing advisory',
              points: [
                'Fortnightly leadership sessions',
                'Direct partner access',
                'Quarterly plan reviews'
              ]
            }
          ],
          label: 'Request a call',
          href: 'mailto:hello@meridian.example'
        }
      },
      {
        id: 'faq',
        type: 'faq',
        props: {
          content: 'Working with us',
          entries: [
            {
              title: 'Are you former operators?',
              body: 'Yes — every partner has led teams in operating businesses before advising.'
            },
            {
              title: 'Do you help with implementation?',
              body: 'We stay through the first six weeks to help your team put the plan into practice.'
            },
            {
              title: 'Who do you usually work with?',
              body: 'SaaS and services companies between £1M and £20M revenue.'
            }
          ]
        }
      },
      {
        id: 'cta',
        type: 'cta',
        props: {
          eyebrow: 'Start with a conversation',
          content: 'Face a decision that matters this quarter?',
          subtitle: 'Book a free 30-minute scoping call with a partner.',
          label: 'Request a call',
          href: 'mailto:hello@meridian.example',
          align: 'center'
        }
      },
      {
        id: 'footer',
        type: 'footer',
        props: {
          content: 'Meridian Advisory',
          subtitle: 'Operating partners for founders at the inflection point.',
          items: [
            'Approach | #approach',
            'Engagements | #engagements',
            'Contact | mailto:hello@meridian.example'
          ],
          alt: '© 2026 Meridian Advisory Ltd.'
        }
      }
    ]
  },
  {
    name: 'Lumen Health Clinic',
    category: 'Healthcare',
    plans: ENTERPRISE_PLANS,
    data: [
      {
        id: 'nav',
        type: 'navbar',
        props: {
          content: 'Lumen Health',
          items: ['Services | #services', 'Care plans | #plans', 'Visit us | #visit'],
          label: 'Book appointment',
          href: 'mailto:reception@lumenhealth.example'
        }
      },
      {
        id: 'hero',
        type: 'hero',
        props: {
          eyebrow: 'Family medicine & wellbeing · Bristol',
          content: 'Calm, unhurried primary care',
          subtitle:
            'Same-week appointments, senior clinicians and a clinic designed to feel less like a waiting room.',
          label: 'Book an appointment',
          href: 'mailto:reception@lumenhealth.example',
          align: 'left'
        }
      },
      {
        id: 'clinic',
        type: 'split',
        props: {
          eyebrow: 'Whole-person care',
          content: 'Time to be heard',
          subtitle:
            'Appointments are 25 minutes as standard. Your clinician sees the full picture and coordinates every next step.',
          items: [
            'Same-week appointments, online or in person',
            'Prescriptions and referrals in one place',
            'Direct messaging with your care team'
          ],
          label: 'Book an appointment',
          href: 'mailto:reception@lumenhealth.example',
          src: '/templates/clinic.svg',
          alt: 'Lumen Health appointment interface',
          mediaSide: 'left'
        }
      },
      {
        id: 'stats',
        type: 'stats',
        props: {
          entries: [
            { title: '25 min', body: 'Standard appointment' },
            { title: '< 48h', body: 'Average wait time' },
            { title: '4.9/5', body: 'Patient rating' }
          ]
        }
      },
      {
        id: 'features',
        type: 'features',
        props: {
          eyebrow: 'Services',
          content: 'Care for every stage of life',
          entries: [
            {
              title: 'Family medicine',
              body: 'Routine care, chronic condition support and preventive health checks for all ages.'
            },
            {
              title: 'Women’s health',
              body: 'Dedicated clinics for contraception, fertility support and menopause care.'
            },
            {
              title: 'Mental wellbeing',
              body: 'Talking therapies and stress management with onward referral when needed.'
            }
          ]
        }
      },
      {
        id: 'plans',
        type: 'pricing',
        props: {
          eyebrow: 'Care plans',
          content: 'Simple monthly plans',
          subtitle: 'NHS patients always welcome. Plans add faster access and extra cover.',
          entries: [
            {
              title: 'Standard',
              meta: 'NHS',
              body: 'Public appointments',
              points: [
                'All standard GP services',
                'Prescriptions at NHS rate',
                'Online consultation'
              ]
            },
            {
              title: 'Lumen Care',
              meta: '£29/mo',
              body: 'For individuals and families',
              points: [
                'Same-week private appointments',
                'Annual health check',
                'Direct messaging with clinicians',
                'Sick notes same day'
              ]
            },
            {
              title: 'Lumen Plus',
              meta: '£59/mo',
              body: 'Comprehensive cover',
              points: [
                'Everything in Lumen Care',
                'Specialist referrals included',
                'Mental health sessions',
                'Priority booking'
              ]
            }
          ],
          label: 'Register with us',
          href: 'mailto:reception@lumenhealth.example'
        }
      },
      {
        id: 'quote',
        type: 'quote',
        props: {
          content:
            'For the first time in years I did not feel rushed. My doctor listened, explained the plan and followed up.',
          author: 'Grace Adeyemi, patient since 2023',
          tone: 'muted'
        }
      },
      {
        id: 'faq',
        type: 'faq',
        props: {
          content: 'Visiting the clinic',
          entries: [
            {
              title: 'Do you accept NHS patients?',
              body: 'Yes — our standard service is available to all registered NHS patients.'
            },
            {
              title: 'How do I cancel an appointment?',
              body: 'Reply to your confirmation message or call reception; no charge with 24 hours’ notice.'
            },
            {
              title: 'Is parking available?',
              body: 'Yes, free on-site parking and step-free access at our Bristol clinic.'
            }
          ]
        }
      },
      {
        id: 'cta',
        type: 'cta',
        props: {
          eyebrow: 'New patients welcome',
          content: 'Your care team is ready when you are',
          subtitle: 'Book an appointment online or call reception on weekdays 8am–6pm.',
          label: 'Book an appointment',
          href: 'mailto:reception@lumenhealth.example',
          align: 'center'
        }
      },
      {
        id: 'footer',
        type: 'footer',
        props: {
          content: 'Lumen Health Clinic',
          subtitle: 'Calm, unhurried primary care in Bristol.',
          items: [
            'Services | #services',
            'Care plans | #plans',
            'Contact | mailto:reception@lumenhealth.example'
          ],
          alt: '© 2026 Lumen Health Clinic. CQC registered.'
        }
      }
    ]
  }
]

/**
 * Additional industry templates maintained as data (exported from the template
 * library) so the showcase covers legal, finance, wellness, hospitality, etc.
 */
const EXTRA_TEMPLATES = JSON.parse(
  readFileSync(path.join(process.cwd(), 'prisma', 'seed-templates-extra.json'), 'utf8')
) as SeedTemplate[]

const PHOTO_BY_CATEGORY: Record<string, string> = {
  Agriculture: 'photo-1500382017468-9049fed747ef',
  Architecture: 'photo-1600210492486-724fe5c67fb0',
  'Beauty & Wellness': 'photo-1540555700478-4be289fbecef',
  Blog: 'photo-1455390582262-044cdead277a',
  Business: 'photo-1497366754035-f200968a6e72',
  Construction: 'photo-1504307651254-35680f356dfd',
  Consulting: 'photo-1497366754035-f200968a6e72',
  Creative: 'photo-1497366216548-37526070297c',
  Education: 'photo-1523240795612-9a054b0db644',
  Event: 'photo-1511578314322-379afb476865',
  Events: 'photo-1511578314322-379afb476865',
  Finance: 'photo-1554224155-6726b3ff858f',
  Fitness: 'photo-1534438327276-14e5300c3a48',
  Healthcare: 'photo-1576091160399-112ba8d25d1d',
  Hospitality: 'photo-1566073771259-6a8506099945',
  Landing: 'photo-1497366754035-f200968a6e72',
  Legal: 'photo-1589829545856-d10d557cf95f',
  Local: 'photo-1517248135467-4c7edcad34c4',
  Music: 'photo-1511379938547-c1f69419868d',
  Nonprofit: 'photo-1598335624134-5bceb5de202d',
  Portfolio: 'photo-1534528741775-53994a69daeb',
  Product: 'photo-1460925895917-afdab827c52f',
  'Real Estate': 'photo-1600596542815-ffad4c1539a9',
  Restaurant: 'photo-1517248135467-4c7edcad34c4',
  Retail: 'photo-1441986300917-64674bd600d8',
  SaaS: 'photo-1460925895917-afdab827c52f',
  Technology: 'photo-1518770660439-4636190af475',
  Travel: 'photo-1500530855697-b586d89ba3ee'
}

function templatePhoto(category: string): string {
  const imageId = PHOTO_BY_CATEGORY[category] ?? 'photo-1497366754035-f200968a6e72'
  return `https://images.unsplash.com/${imageId}?auto=format&fit=crop&w=1800&q=85`
}

function templateHeroLayout(category: string): 'split' | 'overlay' | 'editorial' {
  if (['Events', 'Event', 'Hospitality', 'Restaurant', 'Travel', 'Local'].includes(category))
    return 'overlay'
  if (['Architecture', 'Creative', 'Editorial', 'Portfolio'].includes(category)) return 'editorial'
  return 'split'
}

function sourceNodes(template: SeedTemplate): SeedNode[] {
  return Array.isArray(template.data)
    ? template.data
    : template.data.pages.flatMap((page) => page.nodes)
}

function textProp(node: SeedNode | undefined, key: string, fallback = ''): string {
  const value = node?.props[key]
  return typeof value === 'string' ? value : fallback
}

function rewriteNavigation(node: SeedNode, id: string): SeedNode {
  if (node.type === 'navbar') {
    return {
      ...node,
      id,
      props: {
        ...node.props,
        items: ['About | /about', 'Services | /services', 'Contact | /contact'],
        href: '/contact'
      }
    }
  }
  if (node.type === 'footer') {
    return {
      ...node,
      id,
      props: {
        ...node.props,
        items: ['About | /about', 'Services | /services', 'Contact | /contact']
      }
    }
  }
  return {
    ...node,
    id,
    props: {
      ...node.props,
      href: textProp(node, 'href').startsWith('#') ? '/contact' : textProp(node, 'href')
    }
  }
}

function pageNodes(template: SeedTemplate, nodes: SeedNode[], pageNumber: number): SeedNode[] {
  return nodes.map((node, index) => rewriteNavigation(node, `p${pageNumber}-n${index + 1}`))
}

/** Expand each starter into a real site structure while preserving authored sections. */
function expandTemplate(template: SeedTemplate): SeedTemplate {
  if (!Array.isArray(template.data)) return template
  const source = template.data.filter(
    (node) => node.type !== 'logos' && node.type !== 'testimonials'
  )
  const nav = source.find((node) => node.type === 'navbar')
  const originalHero = source.find((node) => node.type === 'hero')
  const hero = originalHero
    ? {
        ...originalHero,
        props: {
          ...originalHero.props,
          src: templatePhoto(template.category),
          alt: `${template.category} — ${template.name}`,
          heroLayout: templateHeroLayout(template.category),
          mediaSide: ['Finance', 'Healthcare', 'Legal', 'Technology'].includes(template.category)
            ? 'left'
            : 'right'
        }
      }
    : undefined
  const footer = source.find((node) => node.type === 'footer')
  const cta = source.find((node) => node.type === 'cta')
  const regular = source.filter((node) => !['navbar', 'hero', 'footer', 'cta'].includes(node.type))
  const overview = regular.find((node) =>
    ['features', 'split', 'gallery', 'image', 'text'].includes(node.type)
  )
  const services = regular.filter((node) =>
    ['features', 'split', 'steps', 'pricing', 'faq', 'video'].includes(node.type)
  )
  const story = regular
    .filter((node) => ['split', 'text', 'team', 'gallery'].includes(node.type))
    .slice(0, 3)
  // A page should never ship as an empty shell with generic instructions to
  // "tell your story". When a starter has no dedicated story/team content,
  // reuse its authored approach and service sections as useful starting copy.
  const aboutSections =
    story.length > 0
      ? story
      : regular
          .filter((node) => ['features', 'steps', 'split', 'text'].includes(node.type))
          .slice(0, 2)
  const shell = (pageNumber: number, body: SeedNode[]) => [
    ...(nav ? [rewriteNavigation(nav, `p${pageNumber}-nav`)] : []),
    ...pageNodes(template, body, pageNumber),
    ...(footer ? [rewriteNavigation(footer, `p${pageNumber}-footer`)] : [])
  ]
  const pageHero = (pageNumber: number, title: string, subtitle: string): SeedNode | null =>
    hero
      ? {
          ...hero,
          id: `p${pageNumber}-hero`,
          props: { ...hero.props, content: title, subtitle, href: '/contact' }
        }
      : null

  const homeBody = [hero, overview, cta].filter((node): node is SeedNode => Boolean(node))
  const aboutBody = [
    pageHero(
      2,
      `About ${template.name}`,
      textProp(hero, 'subtitle', 'The people, principles and purpose behind the work.')
    ),
    ...aboutSections
  ].filter((node): node is SeedNode => Boolean(node))
  const servicesBody = [
    pageHero(
      3,
      'Services and expertise',
      textProp(hero, 'subtitle', 'Explore the ways we can help.')
    ),
    ...services,
    ...(cta ? [{ ...cta, id: 'p3-cta' }] : [])
  ].filter((node): node is SeedNode => Boolean(node))
  const contactBody: SeedNode[] = [
    ...(pageHero(
      4,
      'Start a conversation',
      'Tell us what you are looking for and we will help you work out the right next step.'
    )
      ? [
          pageHero(
            4,
            'Start a conversation',
            'Tell us what you are looking for and we will help you work out the right next step.'
          )!
        ]
      : []),
    {
      id: 'p4-contact',
      type: 'contact',
      props: {
        eyebrow: 'Contact',
        content: 'Choose the best way to reach us',
        subtitle: 'Replace these examples with your real business contact details.',
        entries: [
          {
            title: 'Email',
            meta: 'hello@yourdomain.com',
            body: 'Use an address your team checks.'
          },
          {
            title: 'Phone',
            meta: '+1 555 0100',
            body: 'Replace with your business number and hours.'
          },
          {
            title: 'Location',
            meta: 'Your business address',
            body: 'Add directions or appointment details.'
          }
        ]
      }
    },
    ...(source.find((node) => node.type === 'faq')
      ? [source.find((node) => node.type === 'faq')!]
      : [])
  ]

  const pages: SeedPage[] = [
    { path: '/', title: 'Home', nodes: shell(1, homeBody) },
    { path: '/about', title: 'About', nodes: shell(2, aboutBody) },
    { path: '/services', title: 'Services', nodes: shell(3, servicesBody) },
    { path: '/contact', title: 'Contact', nodes: shell(4, contactBody) }
  ]
  return { ...template, data: { pages } }
}

/** Keep only the plans whose feature list covers every block in the template. */
function plansForTemplate(template: SeedTemplate): string[] {
  const types = Array.from(new Set(sourceNodes(template).map((node) => node.type)))
  return template.plans.filter((planName) => {
    const plan = PLANS.find((candidate) => candidate.name === planName)
    return Boolean(plan) && types.every((type) => plan!.features.includes(type))
  })
}

/** Full deterministic template set written by the seed. */
const ALL_TEMPLATES: SeedTemplate[] = [...TEMPLATES, ...EXTRA_TEMPLATES]
  .map(expandTemplate)
  .map((template) => ({ ...template, plans: plansForTemplate(template) }))

async function main() {
  const email = 'test@example.com'
  const passwordHash = await bcrypt.hash('password', PASSWORD_HASH_ROUNDS)
  // Dev/demo account. Seeded as SUPERADMIN so the admin console is reachable
  // locally; use `npm run admin:promote -- <email>` to promote real accounts.
  await prisma.user.upsert({
    where: { email },
    update: { emailVerified: new Date(), role: 'SUPERADMIN' },
    create: { email, passwordHash, emailVerified: new Date(), role: 'SUPERADMIN' }
  })

  // Plans unlock a growing set of block types: Basic is free, Pro adds layout
  // blocks, pricing and video, Enterprise adds FAQ.
  for (const plan of PLANS) {
    await prisma.subscriptionPlan.upsert({
      where: { name: plan.name },
      update: { priceCents: plan.priceCents, features: plan.features },
      create: plan
    })
  }

  // Give the demo account an active Enterprise plan so every block and
  // template is unlocked locally.
  const demoUser = await prisma.user.findUniqueOrThrow({
    where: { email },
    select: { id: true }
  })
  const enterprisePlan = await prisma.subscriptionPlan.findUniqueOrThrow({
    where: { name: 'Enterprise' },
    select: { id: true }
  })
  const enterprisePeriodEnd = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
  await prisma.userSubscription.upsert({
    where: { userId: demoUser.id },
    update: {
      planId: enterprisePlan.id,
      status: 'active',
      currentPeriodEnd: enterprisePeriodEnd
    },
    create: {
      userId: demoUser.id,
      planId: enterprisePlan.id,
      status: 'active',
      currentPeriodEnd: enterprisePeriodEnd
    }
  })

  const currentNames = ALL_TEMPLATES.map((template) => template.name)
  // Keep the template library deterministic: drop anything not in the seed set.
  await prisma.template.deleteMany({ where: { name: { notIn: currentNames } } })

  // The template library. Each template connects to the plans that can use it,
  // so a Basic user sees the starter set while Enterprise sees everything.
  for (const template of ALL_TEMPLATES) {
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
