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
  'video',
  'faq'
]
const ENTERPRISE_FEATURES = [...PRO_FEATURES]

const PLANS = [
  { name: 'Basic', priceCents: 0, features: BASIC_FEATURES },
  { name: 'Pro', priceCents: 2900, features: PRO_FEATURES },
  { name: 'Enterprise', priceCents: 9900, features: ENTERPRISE_FEATURES }
]

/** Every tier sees the starter templates; higher tiers also see their own. */
const ALL_PLANS = ['Basic', 'Pro', 'Enterprise']
const PRO_PLANS = ['Pro', 'Enterprise']
const ENTERPRISE_PLANS = ['Enterprise']

type SeedEntry = { title?: string; meta?: string; body?: string; image?: string; points?: string[] }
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
  const imageId =
    category === 'Restaurant'
      ? 'photo-1512621776951-a57141f2eefd'
      : (PHOTO_SET_BY_CATEGORY[category]?.[0] ??
        PHOTO_BY_CATEGORY[category] ??
        'photo-1497366754035-f200968a6e72')
  return `https://images.unsplash.com/${imageId}?auto=format&fit=crop&w=1800&q=85`
}

function templateHeroLayout(category: string): 'split' | 'overlay' | 'editorial' | 'food' {
  if (category === 'Restaurant') return 'food'
  if (['Events', 'Event', 'Hospitality', 'Real Estate', 'Travel', 'Local'].includes(category))
    return 'overlay'
  if (['Architecture', 'Creative', 'Editorial', 'Portfolio'].includes(category)) return 'editorial'
  return 'split'
}

function templateMediaSide(category: string): 'left' | 'right' {
  return new Set([
    'Agriculture',
    'Architecture',
    'Blog',
    'Creative',
    'Editorial',
    'Education',
    'Finance',
    'Healthcare',
    'Legal',
    'Music',
    'Portfolio',
    'Retail',
    'Technology'
  ]).has(category)
    ? 'left'
    : 'right'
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

function templateAccentColor(category: string): string {
  const accents: Record<string, string> = {
    Agency: '#9B5A42',
    Agriculture: '#527849',
    Architecture: '#A45E43',
    'Beauty & Wellness': '#467565',
    Blog: '#8B5B45',
    Business: '#48647B',
    Construction: '#A0653B',
    Consulting: '#49617E',
    Creative: '#A14E66',
    Education: '#3E6C9B',
    Event: '#9B563F',
    Events: '#9B563F',
    Finance: '#3B7657',
    Fitness: '#B04C38',
    Healthcare: '#267A7B',
    Hospitality: '#9A6B3D',
    Legal: '#645281',
    Local: '#47755D',
    Music: '#8150A0',
    Nonprofit: '#3E7858',
    Portfolio: '#A16A36',
    Product: '#4E5FA5',
    'Real Estate': '#477376',
    Restaurant: '#2D9B63',
    Retail: '#9B5D46',
    SaaS: '#52599B',
    Technology: '#367287',
    Travel: '#267A83'
  }
  return accents[category] ?? '#6258D9'
}

const ANCHOR_TO_PAGE: Record<string, string> = {
  '#about': '/about',
  '#story': '/about',
  '#approach': '/services',
  '#services': '/services',
  '#work': '/services',
  '#plans': '/services',
  '#pricing': '/services',
  '#faq': '/contact',
  '#contact': '/contact'
}

const CTA_NODE_TYPES = new Set([
  'navbar',
  'hero',
  'button',
  'cta',
  'pricing',
  'announcement',
  'contact'
])

type CategoryPageBlueprint = {
  path: string
  title: string
  heading: string
  subtitle: string
  sectionHeading: string
  sectionSubtitle: string
  kind: 'gallery' | 'offerings' | 'process' | 'people' | 'faq'
}

// Each template receives two useful, industry-specific routes in addition to
// Home, About, Services and Contact. These are content journeys, not renamed
// copies of the same landing page.
const CATEGORY_PAGE_BLUEPRINTS: Record<string, [CategoryPageBlueprint, CategoryPageBlueprint]> = {
  Agency: [
    {
      path: '/work',
      title: 'Selected work',
      heading: 'Ideas made useful in the real world.',
      subtitle:
        'See how clear positioning, distinctive identity and thoughtful digital work help ambitious teams move forward.',
      sectionHeading: 'Selected collaborations',
      sectionSubtitle: 'A few examples of the thinking and craft behind the work.',
      kind: 'gallery'
    },
    {
      path: '/approach',
      title: 'Our approach',
      heading: 'A small senior team, close to the work.',
      subtitle: 'The right people stay involved from the first question through the final handoff.',
      sectionHeading: 'How a project moves',
      sectionSubtitle: 'A clear sequence, with room to follow the strongest idea.',
      kind: 'process'
    }
  ],
  Agriculture: [
    {
      path: '/in-season',
      title: 'In season',
      heading: 'Good growing follows the season.',
      subtitle:
        'Explore what is ready now, where it was grown and the people who brought it to harvest.',
      sectionHeading: 'From this season',
      sectionSubtitle: 'Fresh picks and useful notes from the farm.',
      kind: 'offerings'
    },
    {
      path: '/visit',
      title: 'Visit the farm',
      heading: 'Spend a day closer to the land.',
      subtitle:
        'Find the farm gate, learn about the growing calendar and plan a visit that fits your group.',
      sectionHeading: 'Plan your visit',
      sectionSubtitle: 'What to expect before you arrive.',
      kind: 'process'
    }
  ],
  Architecture: [
    {
      path: '/projects',
      title: 'Projects',
      heading: 'Spaces shaped around how life happens.',
      subtitle:
        'Explore homes and workplaces grounded in their setting, materials and everyday use.',
      sectionHeading: 'Selected projects',
      sectionSubtitle: 'A closer look at places built with intention.',
      kind: 'gallery'
    },
    {
      path: '/process',
      title: 'Design process',
      heading: 'From first conversation to final detail.',
      subtitle:
        'A collaborative process makes the choices, costs and next steps clear as the design takes shape.',
      sectionHeading: 'A considered process',
      sectionSubtitle: 'The stages that turn an idea into a place.',
      kind: 'process'
    }
  ],
  'Beauty & Wellness': [
    {
      path: '/treatments',
      title: 'Treatments',
      heading: 'Care that meets you where you are.',
      subtitle: 'Compare treatments, timing and the right place to begin your wellbeing routine.',
      sectionHeading: 'Find your treatment',
      sectionSubtitle: 'Thoughtful options, explained clearly.',
      kind: 'offerings'
    },
    {
      path: '/practitioners',
      title: 'Practitioners',
      heading: 'Get to know the people caring for you.',
      subtitle: 'Meet experienced practitioners and learn how they make each visit feel personal.',
      sectionHeading: 'Your care team',
      sectionSubtitle: 'A little more about the people behind the practice.',
      kind: 'people'
    }
  ],
  Business: [
    {
      path: '/advisory',
      title: 'Business advisory',
      heading: 'Make the next business decision with clarity.',
      subtitle: 'Practical support for owners navigating growth, operations and change.',
      sectionHeading: 'Where we can help',
      sectionSubtitle: 'Focused support for the decisions in front of you.',
      kind: 'offerings'
    },
    {
      path: '/insights',
      title: 'Insights',
      heading: 'Useful thinking for the work ahead.',
      subtitle:
        'Short guides and perspectives to help turn a business challenge into a clear next step.',
      sectionHeading: 'Start with a question',
      sectionSubtitle: 'Common topics our clients bring to the table.',
      kind: 'faq'
    }
  ],
  Blog: [
    {
      path: '/journal',
      title: 'Journal',
      heading: 'Stories with room to think.',
      subtitle:
        'Read the latest reporting, essays and field notes from our editors and contributors.',
      sectionHeading: 'Latest stories',
      sectionSubtitle: 'New perspectives from the journal.',
      kind: 'gallery'
    },
    {
      path: '/topics',
      title: 'Topics',
      heading: 'Follow the subjects you care about.',
      subtitle:
        'Browse the archive by theme, writer and series to find the ideas worth returning to.',
      sectionHeading: 'Explore the archive',
      sectionSubtitle: 'A few places to start reading.',
      kind: 'offerings'
    }
  ],
  Construction: [
    {
      path: '/projects',
      title: 'Our projects',
      heading: 'Good work, built to live with.',
      subtitle:
        'See renovations, extensions and new builds delivered with care for the finish and the foundations.',
      sectionHeading: 'Recent work',
      sectionSubtitle: 'A selection of projects and the details that make them work.',
      kind: 'gallery'
    },
    {
      path: '/process',
      title: 'Build process',
      heading: 'Know what happens before work begins.',
      subtitle: 'Understand the stages, decisions and communication that keep a build moving.',
      sectionHeading: 'From first visit to handover',
      sectionSubtitle: 'A straightforward path through the work.',
      kind: 'process'
    }
  ],
  Consulting: [
    {
      path: '/expertise',
      title: 'Expertise',
      heading: 'Get unstuck on the decision that matters.',
      subtitle:
        'Bring a growth, operating or customer challenge and leave with a practical direction.',
      sectionHeading: 'Where we focus',
      sectionSubtitle: 'A few ways we help teams make progress.',
      kind: 'offerings'
    },
    {
      path: '/engagements',
      title: 'Engagements',
      heading: 'Work together, with a clear finish line.',
      subtitle:
        'See how a focused engagement moves from diagnosis to a plan your team can execute.',
      sectionHeading: 'How an engagement works',
      sectionSubtitle: 'Clear steps, shared ownership and useful outcomes.',
      kind: 'process'
    }
  ],
  Creative: [
    {
      path: '/work',
      title: 'Selected work',
      heading: 'Distinctive work with a point of view.',
      subtitle:
        'Explore identities, campaigns and digital experiences built to feel like they belong to the people behind them.',
      sectionHeading: 'A selection of work',
      sectionSubtitle: 'The people, choices and details behind each project.',
      kind: 'gallery'
    },
    {
      path: '/capabilities',
      title: 'Capabilities',
      heading: 'From a first idea to a complete system.',
      subtitle:
        'Bring the studio in for the part you need or work together across the whole experience.',
      sectionHeading: 'What we can shape',
      sectionSubtitle: 'Capabilities that connect strategy to execution.',
      kind: 'offerings'
    }
  ],
  Editorial: [
    {
      path: '/stories',
      title: 'Stories',
      heading: 'Reporting that gives the subject room.',
      subtitle:
        'Read the latest features, interviews and essays from the people closest to the story.',
      sectionHeading: 'The latest issue',
      sectionSubtitle: 'New work from the editorial desk.',
      kind: 'gallery'
    },
    {
      path: '/topics',
      title: 'Topics',
      heading: 'Follow a question across the archive.',
      subtitle:
        'Browse recurring subjects, columns and contributors to find a useful starting point.',
      sectionHeading: 'Browse by subject',
      sectionSubtitle: 'A curated path into the archive.',
      kind: 'offerings'
    }
  ],
  Education: [
    {
      path: '/programmes',
      title: 'Programmes',
      heading: 'Learn something you can put to work.',
      subtitle:
        'Compare guided programmes, practical workshops and flexible ways to keep learning.',
      sectionHeading: 'Choose your learning path',
      sectionSubtitle: 'Formats built around real schedules and goals.',
      kind: 'offerings'
    },
    {
      path: '/admissions',
      title: 'Admissions',
      heading: 'Know what to expect before you begin.',
      subtitle:
        'Find the right programme, understand how enrolment works and get the support you need.',
      sectionHeading: 'Your next step',
      sectionSubtitle: 'From choosing a course to joining the cohort.',
      kind: 'process'
    }
  ],
  Event: [
    {
      path: '/programme',
      title: 'Programme',
      heading: 'A day designed for ideas to travel.',
      subtitle: 'Explore sessions, speakers and practical details before you join us.',
      sectionHeading: 'What is happening',
      sectionSubtitle: 'A considered programme with time to connect.',
      kind: 'offerings'
    },
    {
      path: '/venue',
      title: 'Venue',
      heading: 'Find your way to the gathering.',
      subtitle: 'Plan the journey, check access details and get oriented before event day.',
      sectionHeading: 'Plan your visit',
      sectionSubtitle: 'Everything useful before you arrive.',
      kind: 'faq'
    }
  ],
  Events: [
    {
      path: '/venues',
      title: 'Venues',
      heading: 'Find the right setting for your people.',
      subtitle:
        'Explore spaces for celebrations, launches and gatherings that deserve care in the details.',
      sectionHeading: 'Spaces to gather',
      sectionSubtitle: 'A few settings to help you picture the day.',
      kind: 'gallery'
    },
    {
      path: '/planning',
      title: 'Planning',
      heading: 'A thoughtful plan makes room for the moment.',
      subtitle:
        'See how we bring together the schedule, suppliers and small decisions that make an event feel effortless.',
      sectionHeading: 'How planning works',
      sectionSubtitle: 'A calm path from first idea to final guest.',
      kind: 'process'
    }
  ],
  Finance: [
    {
      path: '/planning',
      title: 'Financial planning',
      heading: 'A plan shaped around real life.',
      subtitle:
        'Understand the choices, trade-offs and next steps behind a more confident financial future.',
      sectionHeading: 'Planning for what matters',
      sectionSubtitle: 'Support for the decisions you are making now.',
      kind: 'offerings'
    },
    {
      path: '/resources',
      title: 'Resources',
      heading: 'Clear answers for money questions.',
      subtitle:
        'Start with practical guides and common questions, then talk to an adviser about your situation.',
      sectionHeading: 'Useful starting points',
      sectionSubtitle: 'Plain language for complex choices.',
      kind: 'faq'
    }
  ],
  Fitness: [
    {
      path: '/training',
      title: 'Training',
      heading: 'Find a way to train that lasts.',
      subtitle:
        'Compare coaching, small groups and independent training built for steady progress.',
      sectionHeading: 'Choose your training',
      sectionSubtitle: 'Different ways to make showing up easier.',
      kind: 'offerings'
    },
    {
      path: '/coaches',
      title: 'Coaches',
      heading: 'Meet the people in your corner.',
      subtitle:
        'Get to know the coaches, their approach and the support you can expect along the way.',
      sectionHeading: 'Your coaching team',
      sectionSubtitle: 'Experience, encouragement and a plan that fits.',
      kind: 'people'
    }
  ],
  Healthcare: [
    {
      path: '/care',
      title: 'Care',
      heading: 'The right care starts with being heard.',
      subtitle: 'Explore care options, what an appointment includes and where to begin.',
      sectionHeading: 'Care designed around people',
      sectionSubtitle: 'Clear steps and support for your next visit.',
      kind: 'offerings'
    },
    {
      path: '/clinicians',
      title: 'Clinicians',
      heading: 'Meet the people looking after you.',
      subtitle:
        'Learn about the clinicians, their areas of practice and how the care team works together.',
      sectionHeading: 'Your clinical team',
      sectionSubtitle: 'People who listen, explain and follow through.',
      kind: 'people'
    }
  ],
  Hospitality: [
    {
      path: '/stay',
      title: 'Stay',
      heading: 'Settle into a slower kind of stay.',
      subtitle:
        'Explore rooms, thoughtful details and the small comforts that help you feel at home.',
      sectionHeading: 'Find your room',
      sectionSubtitle: 'A closer look at the spaces and details.',
      kind: 'offerings'
    },
    {
      path: '/experiences',
      title: 'Experiences',
      heading: 'Make more of the time you are here.',
      subtitle:
        'Discover dining, local places and experiences shaped by the character of the destination.',
      sectionHeading: 'Ways to spend the day',
      sectionSubtitle: 'Good places to begin exploring.',
      kind: 'gallery'
    }
  ],
  Legal: [
    {
      path: '/expertise',
      title: 'Expertise',
      heading: 'Clear counsel for the decisions ahead.',
      subtitle: 'Understand where we can help and what a first conversation can make clearer.',
      sectionHeading: 'Areas of practice',
      sectionSubtitle: 'Focused advice for complex situations.',
      kind: 'offerings'
    },
    {
      path: '/people',
      title: 'Our people',
      heading: 'Work directly with experienced counsel.',
      subtitle:
        'Meet the people who will listen closely, explain your options and stay accountable to the work.',
      sectionHeading: 'The people behind the advice',
      sectionSubtitle: 'A practical, personal approach to counsel.',
      kind: 'people'
    }
  ],
  Local: [
    {
      path: '/menu',
      title: 'Menu',
      heading: 'Good things, made close to home.',
      subtitle: 'Explore seasonal favorites, daily specials and the ingredients behind the menu.',
      sectionHeading: 'On the menu',
      sectionSubtitle: 'A few neighborhood favorites to begin with.',
      kind: 'offerings'
    },
    {
      path: '/visit',
      title: 'Visit',
      heading: 'Make yourself at home in the neighborhood.',
      subtitle: 'Find opening hours, directions and the little details that make a visit easy.',
      sectionHeading: 'Before you stop by',
      sectionSubtitle: 'Useful details for your next visit.',
      kind: 'faq'
    }
  ],
  Music: [
    {
      path: '/studio',
      title: 'Studio',
      heading: 'A good room changes what you can make.',
      subtitle:
        'Explore the recording spaces, equipment and people who help an idea become a finished track.',
      sectionHeading: 'Inside the studio',
      sectionSubtitle: 'Spaces made for focused creative work.',
      kind: 'gallery'
    },
    {
      path: '/sessions',
      title: 'Sessions',
      heading: 'Bring your next session to life.',
      subtitle:
        'Compare recording, rehearsal and production support, then find a time to talk through the details.',
      sectionHeading: 'Ways to work together',
      sectionSubtitle: 'Flexible support for musicians and teams.',
      kind: 'offerings'
    }
  ],
  Nonprofit: [
    {
      path: '/our-work',
      title: 'Our work',
      heading: 'See what neighbors are changing together.',
      subtitle: 'Explore the programmes, places and partnerships moving the mission forward.',
      sectionHeading: 'Work rooted in community',
      sectionSubtitle: 'A closer look at the people and places involved.',
      kind: 'gallery'
    },
    {
      path: '/get-involved',
      title: 'Get involved',
      heading: 'There is a useful place for you here.',
      subtitle: 'Give time, share skills or support the work in a way that fits your capacity.',
      sectionHeading: 'Ways to take part',
      sectionSubtitle: 'Start with one action that feels right.',
      kind: 'process'
    }
  ],
  Portfolio: [
    {
      path: '/work',
      title: 'Selected work',
      heading: 'A few projects, and the thinking behind them.',
      subtitle:
        'Explore the outcomes, constraints and collaborations that shaped each piece of work.',
      sectionHeading: 'Selected projects',
      sectionSubtitle: 'A closer look at the work and the decisions behind it.',
      kind: 'gallery'
    },
    {
      path: '/capabilities',
      title: 'Capabilities',
      heading: 'The right skills for the problem at hand.',
      subtitle:
        'See how research, strategy and design come together across different kinds of projects.',
      sectionHeading: 'What I can help with',
      sectionSubtitle: 'A focused set of capabilities, shaped around the brief.',
      kind: 'offerings'
    }
  ],
  Product: [
    {
      path: '/product',
      title: 'Product',
      heading: 'A clearer way to get the work done.',
      subtitle:
        'See how the product fits into real workflows, what it helps with and where to begin.',
      sectionHeading: 'Made for the everyday workflow',
      sectionSubtitle: 'A closer look at the product in use.',
      kind: 'offerings'
    },
    {
      path: '/use-cases',
      title: 'Use cases',
      heading: 'See how teams make it their own.',
      subtitle: 'Explore practical workflows and the problems the product is built to solve.',
      sectionHeading: 'Start with your workflow',
      sectionSubtitle: 'Common ways teams put the product to work.',
      kind: 'process'
    }
  ],
  Retail: [
    {
      path: '/collection',
      title: 'Collection',
      heading: 'Useful objects with a story to tell.',
      subtitle:
        'Browse considered pieces selected for their materials, makers and life beyond the shelf.',
      sectionHeading: 'The current collection',
      sectionSubtitle: 'A few pieces worth a closer look.',
      kind: 'offerings'
    },
    {
      path: '/makers',
      title: 'Makers',
      heading: 'Meet the people behind the objects.',
      subtitle:
        'Learn how independent makers work, what they value and why each piece is made the way it is.',
      sectionHeading: 'People who make things well',
      sectionSubtitle: 'The hands and ideas behind the collection.',
      kind: 'gallery'
    }
  ],
  SaaS: [
    {
      path: '/platform',
      title: 'Platform',
      heading: 'One calm view of the work that matters.',
      subtitle:
        'See the product, the workflow and the integrations that make the platform useful day to day.',
      sectionHeading: 'A platform built around the work',
      sectionSubtitle: 'The pieces that help teams get from signal to action.',
      kind: 'offerings'
    },
    {
      path: '/solutions',
      title: 'Solutions',
      heading: 'Make your team’s workflow work better.',
      subtitle: 'Explore common use cases and how teams adapt the platform to their own needs.',
      sectionHeading: 'Start with the problem',
      sectionSubtitle: 'A few ways teams put the platform to work.',
      kind: 'process'
    }
  ],
  Technology: [
    {
      path: '/solutions',
      title: 'Solutions',
      heading: 'Useful technology, built around people.',
      subtitle:
        'Explore the services, products and support that turn complex needs into dependable systems.',
      sectionHeading: 'What we can solve together',
      sectionSubtitle: 'A few areas where thoughtful technology makes a difference.',
      kind: 'offerings'
    },
    {
      path: '/work',
      title: 'Selected work',
      heading: 'Technology made tangible in the real world.',
      subtitle: 'See the teams, systems and outcomes behind selected projects.',
      sectionHeading: 'Projects and partnerships',
      sectionSubtitle: 'The people and decisions behind the delivery.',
      kind: 'gallery'
    }
  ],
  Travel: [
    {
      path: '/journeys',
      title: 'Journeys',
      heading: 'Trips with room for discovery.',
      subtitle:
        'Compare thoughtful itineraries shaped by local knowledge, good pacing and time to explore.',
      sectionHeading: 'Find your kind of journey',
      sectionSubtitle: 'A few ways to see a place with more meaning.',
      kind: 'offerings'
    },
    {
      path: '/destinations',
      title: 'Destinations',
      heading: 'Get to know a place before you go.',
      subtitle:
        'Explore the neighborhoods, people and small details that make each destination memorable.',
      sectionHeading: 'Places to begin',
      sectionSubtitle: 'Local perspective for your next trip.',
      kind: 'gallery'
    }
  ]
}

type ContactExperience = {
  heading: string
  subtitle: string
  formTitle: string
  subjectLabel: string
  messageLabel: string
  submitLabel: string
}

const CONTACT_EXPERIENCES: Record<string, ContactExperience> = {
  Agency: {
    heading: 'Let’s talk about the work',
    subtitle: 'Share the challenge, ambition or opportunity you want to move forward.',
    formTitle: 'Start a project conversation',
    subjectLabel: 'What are you looking to build?',
    messageLabel: 'Goals, timing and anything we should know',
    submitLabel: 'Request a project call'
  },
  Agriculture: {
    heading: 'Come closer to the growing',
    subtitle: 'Ask about seasonal produce, a farm visit or working together.',
    formTitle: 'Ask the farm team',
    subjectLabel: 'Produce, visit or partnership',
    messageLabel: 'Dates, quantities or questions',
    submitLabel: 'Send to the farm'
  },
  Architecture: {
    heading: 'Bring us the place and the possibility',
    subtitle:
      'Tell us where the project is, what you hope to change and where you are in the process.',
    formTitle: 'Discuss a project',
    subjectLabel: 'Project type',
    messageLabel: 'Site, goals, timeline and questions',
    submitLabel: 'Request a consultation'
  },
  'Beauty & Wellness': {
    heading: 'Make time for your next visit',
    subtitle: 'Tell us what you are looking for and we will help you find the right treatment.',
    formTitle: 'Request an appointment',
    subjectLabel: 'Treatment or practitioner',
    messageLabel: 'Preferred day, time and anything we should know',
    submitLabel: 'Request a treatment'
  },
  Business: {
    heading: 'Let’s make the next move clearer',
    subtitle:
      'Tell us what is changing in your business and where a little focused support would help.',
    formTitle: 'Talk with an advisor',
    subjectLabel: 'The decision you are working through',
    messageLabel: 'A little context about your business and goals',
    submitLabel: 'Request an advisory call'
  },
  Construction: {
    heading: 'Tell us what you want to build',
    subtitle: 'Share the site, scope and timing. We will arrange a practical first conversation.',
    formTitle: 'Discuss a build',
    subjectLabel: 'Renovation, extension or new build',
    messageLabel: 'Site details, timing and what matters most',
    submitLabel: 'Request a site conversation'
  },
  Consulting: {
    heading: 'Bring us the difficult question',
    subtitle: 'Give us a little context and we will suggest a useful way to start.',
    formTitle: 'Talk through a challenge',
    subjectLabel: 'The decision or opportunity',
    messageLabel: 'What is happening and what needs to change?',
    submitLabel: 'Request a consultation'
  },
  Creative: {
    heading: 'Let’s make something distinctive',
    subtitle: 'Tell us about the brief, the audience and what a strong result would make possible.',
    formTitle: 'Start a creative brief',
    subjectLabel: 'Brand, campaign or digital project',
    messageLabel: 'Audience, goals and timing',
    submitLabel: 'Discuss the brief'
  },
  Editorial: {
    heading: 'Send a story our way',
    subtitle: 'Pitch a story, ask about the journal or share a response with the editorial team.',
    formTitle: 'Contact the editors',
    subjectLabel: 'Story pitch or editorial question',
    messageLabel: 'The idea, people and sources involved',
    submitLabel: 'Send to the editors'
  },
  Education: {
    heading: 'Find the right learning path',
    subtitle: 'Tell us what you want to learn and we will help you choose a programme.',
    formTitle: 'Ask about a programme',
    subjectLabel: 'Programme or course',
    messageLabel: 'Your goals, availability and questions',
    submitLabel: 'Ask about a place'
  },
  Event: {
    heading: 'Make a plan for the gathering',
    subtitle: 'Ask about the programme, access, tickets or bringing a group.',
    formTitle: 'Contact the event team',
    subjectLabel: 'Programme, tickets or access',
    messageLabel: 'Your question and any important details',
    submitLabel: 'Contact the organisers'
  },
  Events: {
    heading: 'Tell us what you are bringing together',
    subtitle: 'Share the date, audience and feeling you want people to leave with.',
    formTitle: 'Plan an event',
    subjectLabel: 'Event date and guest count',
    messageLabel: 'Purpose, venue and production needs',
    submitLabel: 'Request an event call'
  },
  Finance: {
    heading: 'Start with a clear conversation',
    subtitle:
      'Tell us what you are planning for. We will arrange an initial conversation about your goals.',
    formTitle: 'Talk with an advisor',
    subjectLabel: 'Planning area',
    messageLabel: 'Your goals and questions',
    submitLabel: 'Request a call'
  },
  Fitness: {
    heading: 'Find a training rhythm that fits',
    subtitle: 'Tell us what you want to work on and when you would like to train.',
    formTitle: 'Find your training plan',
    subjectLabel: 'Training goal or membership',
    messageLabel: 'Availability, experience and anything we should know',
    submitLabel: 'Request an introduction'
  },
  Healthcare: {
    heading: 'Let’s find the right care',
    subtitle: 'Share what kind of appointment you need. The care team will help with next steps.',
    formTitle: 'Request an appointment',
    subjectLabel: 'Appointment type',
    messageLabel: 'What would you like help with?',
    submitLabel: 'Request an appointment'
  },
  Hospitality: {
    heading: 'Plan a stay that feels like yours',
    subtitle: 'Ask about dates, rooms or experiences and the team will help you plan.',
    formTitle: 'Ask about your stay',
    subjectLabel: 'Dates and number of guests',
    messageLabel: 'Room, access or experience preferences',
    submitLabel: 'Check availability'
  },
  Legal: {
    heading: 'Arrange a confidential first conversation',
    subtitle:
      'Share only a brief outline. The team will explain the best way to discuss your matter.',
    formTitle: 'Request a consultation',
    subjectLabel: 'Area of law',
    messageLabel: 'A short outline of the matter (please avoid sensitive details)',
    submitLabel: 'Request a consultation'
  },
  Local: {
    heading: 'We’d love to welcome you',
    subtitle: 'Ask about a visit, a group booking or what is happening in the neighborhood.',
    formTitle: 'Plan a visit',
    subjectLabel: 'Booking or general question',
    messageLabel: 'Date, party size and any useful details',
    submitLabel: 'Send your question'
  },
  Music: {
    heading: 'Bring your next session to life',
    subtitle: 'Tell us what you are making and the time or space you need.',
    formTitle: 'Talk with the studio',
    subjectLabel: 'Recording, production or rehearsal',
    messageLabel: 'Dates, setup and project details',
    submitLabel: 'Ask about studio time'
  },
  Nonprofit: {
    heading: 'Find your place in the work',
    subtitle: 'Ask about volunteering, partnerships, donations or the community programmes.',
    formTitle: 'Connect with the team',
    subjectLabel: 'Volunteer, partner or support',
    messageLabel: 'How you would like to get involved',
    submitLabel: 'Send to the team'
  },
  Portfolio: {
    heading: 'Tell me what you are working on',
    subtitle: 'Share the brief, the people it needs to reach and what success looks like.',
    formTitle: 'Start a project conversation',
    subjectLabel: 'Project or collaboration',
    messageLabel: 'Brief, timing and any questions',
    submitLabel: 'Discuss a project'
  },
  'Real Estate': {
    heading: 'Tell us about your next move',
    subtitle:
      'Buying, selling or renting, start with what matters to you and where you hope to go next.',
    formTitle: 'Talk with a local property advisor',
    subjectLabel: 'Buying, selling or renting',
    messageLabel: 'Neighborhoods, timing and what you need from a home',
    submitLabel: 'Send your property enquiry'
  },
  Product: {
    heading: 'See whether it fits your workflow',
    subtitle:
      'Tell us what your team is trying to improve and we will point you to the right next step.',
    formTitle: 'Talk with the product team',
    subjectLabel: 'Your team and use case',
    messageLabel: 'The workflow you want to improve',
    submitLabel: 'Ask the product team'
  },
  Retail: {
    heading: 'We can help you find the right piece',
    subtitle: 'Ask about an item, a maker or visiting the shop.',
    formTitle: 'Ask the shop team',
    subjectLabel: 'Item or maker',
    messageLabel: 'What you are looking for',
    submitLabel: 'Send a shop enquiry'
  },
  SaaS: {
    heading: 'Let’s make your workflow work better',
    subtitle: 'Tell us how your team works today and what you want to make easier.',
    formTitle: 'Talk with our team',
    subjectLabel: 'Team size or workflow',
    messageLabel: 'What you want the platform to help with',
    submitLabel: 'Request a product conversation'
  },
  Technology: {
    heading: 'Tell us what needs to work better',
    subtitle:
      'Share the system, constraint or opportunity and we will help you find a clear first step.',
    formTitle: 'Talk with a specialist',
    subjectLabel: 'Product, system or project',
    messageLabel: 'What is happening and what outcome you need',
    submitLabel: 'Request a technical conversation'
  },
  Travel: {
    heading: 'Let’s plan somewhere worth going',
    subtitle: 'Tell us where you are curious about and what you want from the journey.',
    formTitle: 'Plan a journey',
    subjectLabel: 'Destination and travel dates',
    messageLabel: 'Who is travelling and what you enjoy',
    submitLabel: 'Ask a travel planner'
  }
}

function rewriteNavigation(
  node: SeedNode,
  id: string,
  accentColor: string,
  brand = '',
  category = ''
): SeedNode {
  if (node.type === 'navbar') {
    const categoryPages = CATEGORY_PAGE_BLUEPRINTS[category]
    const items =
      brand === 'Cove & Key Realty'
        ? ['Homes | /homes', 'Neighborhoods | /neighborhoods', 'Our people | /people']
        : brand === 'Neighbourhood Table'
          ? ['Our menu | /menu', 'Build your bowl | /build', 'Find us | /locations']
          : categoryPages
            ? categoryPages.map((page) => `${page.title} | ${page.path}`).concat(['About | /about'])
            : ['About | /about', 'Services | /services', 'Contact | /contact']
    return {
      ...node,
      id,
      props: {
        ...node.props,
        content: textProp(node, 'content') || brand || 'Your brand',
        accentColor,
        items,
        label:
          textProp(node, 'label') ||
          (brand === 'Cove & Key Realty'
            ? 'Home valuation'
            : brand === 'Neighbourhood Table'
              ? 'View the menu'
              : 'Get in touch'),
        href:
          brand === 'Cove & Key Realty'
            ? '/sell'
            : brand === 'Neighbourhood Table'
              ? '/menu'
              : '/contact'
      }
    }
  }
  if (node.type === 'footer') {
    const categoryPages = CATEGORY_PAGE_BLUEPRINTS[category]
    const rawAlt = textProp(node, 'alt')
    const alt =
      rawAlt && !/^replace this example/i.test(rawAlt)
        ? rawAlt
        : `© ${new Date().getFullYear()} ${brand || 'All rights reserved.'}`
    const items =
      brand === 'Cove & Key Realty'
        ? [
            'Homes | /homes',
            'Neighborhoods | /neighborhoods',
            'Home valuation | /sell',
            'Our people | /people'
          ]
        : brand === 'Neighbourhood Table'
          ? [
              'Our menu | /menu',
              'Build your bowl | /build',
              'Locations | /locations',
              'Verde Perks | /perks'
            ]
          : categoryPages
            ? categoryPages
                .map((page) => `${page.title} | ${page.path}`)
                .concat(['Services | /services', 'Contact | /contact'])
                .slice(0, 4)
            : ['About | /about', 'Services | /services', 'Contact | /contact']
    return {
      ...node,
      id,
      props: {
        ...node.props,
        alt,
        items
      }
    }
  }
  if (node.type === 'contact' && brand !== 'Neighbourhood Table') {
    const contact = CONTACT_EXPERIENCES[category]
    return {
      ...node,
      id,
      props: {
        ...node.props,
        ...(contact
          ? {
              formTitle: textProp(node, 'formTitle') || contact.formTitle,
              subjectLabel: textProp(node, 'subjectLabel') || contact.subjectLabel,
              messageLabel: textProp(node, 'messageLabel') || contact.messageLabel,
              submitLabel: textProp(node, 'submitLabel') || contact.submitLabel
            }
          : {})
      }
    }
  }
  const raw = textProp(node, 'href')
  let href =
    brand === 'Cove & Key Realty' && node.type === 'hero' && textProp(node, 'label').trim()
      ? '/homes'
      : brand === 'Cove & Key Realty' && node.type === 'cta'
        ? '/sell'
        : brand === 'Neighbourhood Table' && node.type === 'hero' && textProp(node, 'label').trim()
          ? '/menu'
          : brand === 'Neighbourhood Table' && node.type === 'cta'
            ? '/locations'
            : raw
  if (raw.startsWith('#')) {
    href = ANCHOR_TO_PAGE[raw.toLowerCase()] ?? '/contact'
  } else if (raw.startsWith('mailto:') && raw.endsWith('.example')) {
    href = '/contact'
  } else if (!raw && CTA_NODE_TYPES.has(node.type) && textProp(node, 'label').trim()) {
    href = '/contact'
  }
  return {
    ...node,
    id,
    props: {
      ...node.props,
      ...(CTA_NODE_TYPES.has(node.type) || raw ? { href } : {})
    }
  }
}

function pageNodes(template: SeedTemplate, nodes: SeedNode[], pageNumber: number): SeedNode[] {
  const accentColor = templateAccentColor(template.category)
  return nodes.map((node, index) =>
    rewriteNavigation(
      node,
      `p${pageNumber}-n${index + 1}`,
      accentColor,
      template.name,
      template.category
    )
  )
}

/** Distinct photographic art direction for secondary sections by industry. */
const PHOTO_SET_BY_CATEGORY: Record<string, [string, string, string]> = {
  Agency: [
    'photo-1497366216548-37526070297c',
    'photo-1497366754035-f200968a6e72',
    'photo-1558655146-9f40138edfeb'
  ],
  Agriculture: [
    'photo-1500382017468-9049fed747ef',
    'photo-1472396961693-142e6e269027',
    'photo-1464226184884-fa280b87c399'
  ],
  Architecture: [
    'photo-1600210492486-724fe5c67fb0',
    'photo-1600607687939-ce8a6c25118c',
    'photo-1600566753086-00f18fb6b3ea'
  ],
  'Beauty & Wellness': [
    'photo-1540555700478-4be289fbecef',
    'photo-1515377905703-c4788e51af15',
    'photo-1545205597-3d9d02c29597'
  ],
  Blog: [
    'photo-1455390582262-044cdead277a',
    'photo-1499750310107-5fef28a66643',
    'photo-1456324504439-367cee3b3c32'
  ],
  Business: [
    'photo-1497366754035-f200968a6e72',
    'photo-1497366811353-6870744d04b2',
    'photo-1524758631624-e2822e304c36'
  ],
  Construction: [
    'photo-1504307651254-35680f356dfd',
    'photo-1503387762-592deb58ef4e',
    'photo-1541888946425-d81bb19240f5'
  ],
  Consulting: [
    'photo-1497366754035-f200968a6e72',
    'photo-1521737711867-e3b97375f902',
    'photo-1524758631624-e2822e304c36'
  ],
  Creative: [
    'photo-1497366216548-37526070297c',
    'photo-1513364776144-60967b0f800f',
    'photo-1455390582262-044cdead277a'
  ],
  Editorial: [
    'photo-1455390582262-044cdead277a',
    'photo-1499750310107-5fef28a66643',
    'photo-1504711434969-e33886168f5c'
  ],
  Education: [
    'photo-1523240795612-9a054b0db644',
    'photo-1503676260728-1c00da094a0b',
    'photo-1509062522246-3755977927d7'
  ],
  Event: [
    'photo-1511578314322-379afb476865',
    'photo-1492684223066-81342ee5ff30',
    'photo-1505236858219-8359eb29e329'
  ],
  Events: [
    'photo-1511578314322-379afb476865',
    'photo-1492684223066-81342ee5ff30',
    'photo-1505236858219-8359eb29e329'
  ],
  Finance: [
    'photo-1554224155-6726b3ff858f',
    'photo-1460925895917-afdab827c52f',
    'photo-1554224154-22dec7ec8818'
  ],
  Fitness: [
    'photo-1534438327276-14e5300c3a48',
    'photo-1517836357463-d25dfeac3438',
    'photo-1518611012118-696072aa579a'
  ],
  Healthcare: [
    'photo-1576091160399-112ba8d25d1d',
    'photo-1559757148-5c350d0d3c56',
    'photo-1579684385127-1ef15d508118'
  ],
  Hospitality: [
    'photo-1566073771259-6a8506099945',
    'photo-1571896349842-33c89424de2d',
    'photo-1510798831971-661eb04b3739'
  ],
  Legal: [
    'photo-1589829545856-d10d557cf95f',
    'photo-1505664194779-8beaceb93744',
    'photo-1450101499163-c8848c66ca85'
  ],
  Local: [
    'photo-1517248135467-4c7edcad34c4',
    'photo-1555396273-367ea4eb4db5',
    'photo-1414235077428-338989a2e8c0'
  ],
  Music: [
    'photo-1511379938547-c1f69419868d',
    'photo-1506157786151-b8491531f063',
    'photo-1516280440614-37939bbacd81'
  ],
  Nonprofit: [
    'photo-1531206715517-5c0ba140b2b8',
    'photo-1559027615-cd4628902d4a',
    'photo-1488521787991-ed7bbaae773c'
  ],
  Portfolio: [
    'photo-1534528741775-53994a69daeb',
    'photo-1497366216548-37526070297c',
    'photo-1513364776144-60967b0f800f'
  ],
  Product: [
    'photo-1460925895917-afdab827c52f',
    'photo-1558655146-9f40138edfeb',
    'photo-1551288049-bebda4e38f71'
  ],
  'Real Estate': [
    'photo-1600596542815-ffad4c1539a9',
    'photo-1600607687939-ce8a6c25118c',
    'photo-1600566753190-17f0baa2a6c3'
  ],
  Restaurant: [
    'photo-1512621776951-a57141f2eefd',
    'photo-1547592180-85f173990554',
    'photo-1540420773420-3366772f4999'
  ],
  Retail: [
    'photo-1441986300917-64674bd600d8',
    'photo-1490312278390-ab64016e0aa9',
    'photo-1472851294608-062f824d29cc'
  ],
  SaaS: [
    'photo-1551288049-bebda4e38f71',
    'photo-1460925895917-afdab827c52f',
    'photo-1558655146-9f40138edfeb'
  ],
  Technology: [
    'photo-1518770660439-4636190af475',
    'photo-1550751827-4bd374c3f58b',
    'photo-1519389950473-47ba0277781c'
  ],
  Travel: [
    'photo-1500530855697-b586d89ba3ee',
    'photo-1476514525535-07fb3b4ae5f1',
    'photo-1464822759023-fed622ff2c3b'
  ]
}

function categoryArt(category: string): [string, string, string] {
  const images = PHOTO_SET_BY_CATEGORY[category] ?? [
    'photo-1497366754035-f200968a6e72',
    'photo-1524758631624-e2822e304c36',
    'photo-1497366811353-6870744d04b2'
  ]
  return images.map(
    (id) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1400&q=82`
  ) as [string, string, string]
}

const LOCATION_BY_CATEGORY: Record<string, string> = {
  Agency: 'Copenhagen',
  Agriculture: 'The Cotswolds',
  Architecture: 'London',
  'Beauty & Wellness': 'Brighton',
  Blog: 'London',
  Business: 'London',
  Construction: 'Manchester',
  Consulting: 'Edinburgh',
  Creative: 'Bristol',
  Editorial: 'London',
  Education: 'Cambridge',
  Event: 'London',
  Events: 'London',
  Finance: 'Edinburgh',
  Fitness: 'Leeds',
  Healthcare: 'Bristol',
  Hospitality: 'The Lake District',
  Legal: 'London',
  Local: 'Bristol',
  Music: 'Manchester',
  Nonprofit: 'Bristol',
  Portfolio: 'London',
  Product: 'Remote',
  'Real Estate': 'Bath',
  Restaurant: 'Bristol',
  Retail: 'Brighton',
  SaaS: 'Remote',
  Technology: 'London',
  Travel: 'Lisbon'
}

function categoryLocation(category: string): string {
  return LOCATION_BY_CATEGORY[category] ?? 'London'
}

const BASE_PRICE_BY_CATEGORY: Record<string, number> = {
  Agency: 2500,
  Agriculture: 450,
  Architecture: 1800,
  'Beauty & Wellness': 65,
  Business: 900,
  Construction: 3200,
  Consulting: 1200,
  Creative: 900,
  Education: 60,
  Finance: 900,
  Fitness: 45,
  Healthcare: 85,
  Legal: 1500,
  Music: 400,
  Portfolio: 600,
  Product: 29,
  'Real Estate': 1200,
  SaaS: 29,
  Technology: 1400
}

const METRICS_BY_CATEGORY: Record<string, [string, string][]> = {
  Agency: [
    ['48', 'Launches delivered'],
    ['9 yrs', 'Independent studio'],
    ['4.9/5', 'Client rating']
  ],
  Agriculture: [
    ['3', 'Growing seasons'],
    ['120', 'Families fed weekly'],
    ['0', 'Synthetic inputs']
  ],
  Architecture: [
    ['12 yrs', 'In practice'],
    ['64', 'Projects completed'],
    ['3', 'Design awards']
  ],
  'Beauty & Wellness': [
    ['6', 'Experienced therapists'],
    ['4.9/5', 'Client rating'],
    ['45 min', 'Standard treatment']
  ],
  Business: [
    ['120+', 'Teams advised'],
    ['18 yrs', 'Combined experience'],
    ['96%', 'Client retention']
  ],
  Construction: [
    ['140', 'Projects delivered'],
    ['15 yrs', 'On site'],
    ['100%', 'Fixed-price quotes']
  ],
  Consulting: [
    ['120+', 'Founders advised'],
    ['3 wks', 'To a clear plan'],
    ['12 yrs', 'Partner experience']
  ],
  Creative: [
    ['80+', 'Brands shaped'],
    ['11', 'Design awards'],
    ['4.9/5', 'Client rating']
  ],
  Editorial: [
    ['14', 'Issues published'],
    ['6k', 'Subscribers'],
    ['2 wks', 'Publishing rhythm']
  ],
  Education: [
    ['900+', 'Learners supported'],
    ['48', 'Courses and workshops'],
    ['94%', 'Would recommend']
  ],
  Event: [
    ['32', 'Talks and workshops'],
    ['1,200', 'Attendees'],
    ['3 days', 'Of programming']
  ],
  Events: [
    ['140', 'Events hosted'],
    ['8 yrs', 'Production experience'],
    ['4.8/5', 'Guest rating']
  ],
  Finance: [
    ['£240m', 'Assets advised'],
    ['1,100', 'Clients supported'],
    ['15 yrs', 'In practice']
  ],
  Fitness: [
    ['600+', 'Members'],
    ['24/7', 'Gym access'],
    ['30+', 'Weekly classes']
  ],
  Healthcare: [
    ['25 min', 'Standard appointment'],
    ['< 48h', 'Average wait'],
    ['5,000+', 'Patients cared for']
  ],
  Hospitality: [
    ['14', 'Rooms and suites'],
    ['4.8/5', 'Guest rating'],
    ['2', 'Restaurants']
  ],
  Legal: [
    ['25 yrs', 'Combined practice'],
    ['400+', 'Matters resolved'],
    ['4.9/5', 'Client feedback']
  ],
  Local: [
    ['7am', 'Open daily from'],
    ['12 yrs', 'On the high street'],
    ['4.9/5', 'Local rating']
  ],
  Music: [
    ['120+', 'Shows played'],
    ['3', 'Studio releases'],
    ['6', 'Awards & features']
  ],
  Nonprofit: [
    ['14', 'Projects completed'],
    ['1,200', 'Volunteers'],
    ['8,000', 'Trees planted']
  ],
  Portfolio: [
    ['48', 'Products shipped'],
    ['9 yrs', 'Design practice'],
    ['38%', 'Avg. activation lift']
  ],
  Product: [
    ['10k+', 'Early members'],
    ['2.4h', 'Saved weekly'],
    ['98%', 'Triage accuracy']
  ],
  'Real Estate': [
    ['220', 'Homes sold'],
    ['14 yrs', 'Local knowledge'],
    ['21 days', 'Average time to offer']
  ],
  Restaurant: [
    ['4.9/5', 'Guest rating'],
    ['7', 'Seasonal menus yearly'],
    ['2', 'Cooking awards']
  ],
  Retail: [
    ['1,200', 'Products curated'],
    ['4.8/5', 'Customer rating'],
    ['2', 'Shops in the city']
  ],
  SaaS: [
    ['4,200+', 'Teams onboard'],
    ['6 days', 'Faster close'],
    ['99.99%', 'Uptime SLA']
  ],
  Technology: [
    ['60+', 'Product releases'],
    ['99.9%', 'Platform uptime'],
    ['12 yrs', 'Building software']
  ],
  Travel: [
    ['48', 'Destinations'],
    ['4.9/5', 'Traveller rating'],
    ['18 yrs', 'Crafting journeys']
  ]
}

function categoryMetrics(category: string): SeedEntry[] {
  const rows = METRICS_BY_CATEGORY[category] ?? [
    ['12 yrs', 'Experience'],
    ['240+', 'Clients served'],
    ['4.9/5', 'Average rating']
  ]
  return rows.map(([title, body]) => ({ title, body }))
}

function categoryPricing(
  category: string,
  services: { title: string }[],
  brand: string
): SeedEntry[] | null {
  // Do not invent fixed fees for regulated or clinical work. Those pages lead
  // with the enquiry flow and leave current rates to the real practice.
  if (['Finance', 'Healthcare', 'Legal'].includes(category)) return null
  const base = BASE_PRICE_BY_CATEGORY[category]
  if (!base) return null
  const monthly = ['Product', 'SaaS', 'Fitness', 'Education', 'Beauty & Wellness'].includes(
    category
  )
  const currency = (value: number) => (monthly ? `$${value}/mo` : `From $${value}`)
  const names = services.map((service) => service.title).filter(Boolean)
  const first = names[0] ?? 'Core service'
  const second = names[1] ?? 'Additional support'
  const third = names[2] ?? 'Ongoing partnership'
  return [
    {
      title: monthly ? 'Starter' : 'Essential',
      meta: currency(base),
      body: `For getting started with ${brand}`,
      points: [first, 'Clear scope and timeline', 'Email support']
    },
    {
      title: monthly ? 'Team' : 'Professional',
      meta: currency(Math.round(base * 2)),
      body: 'For growing teams with more to deliver',
      points: [first, second, 'Priority scheduling', 'Regular progress reviews']
    },
    {
      title: 'Partner',
      meta: 'Custom quote',
      body: 'For complex and ongoing work',
      points: [first, second, third, 'Dedicated point of contact']
    }
  ]
}

function categorySteps(category: string, brand: string, location: string): SeedEntry[] {
  return [
    {
      title: 'Start with a conversation',
      body: 'Share what you are working on, what matters most and any questions you want to answer.'
    },
    {
      title: 'Agree on a plan',
      body: 'Set out the scope, responsibilities, timing and cost together before the work begins.'
    },
    {
      title: 'Move the work forward',
      body: 'Review progress at useful points and make decisions together as the work takes shape.'
    }
  ]
}

function categoryFaqs(
  category: string,
  brand: string,
  services: { title: string; body: string }[],
  location: string,
  email: string,
  pricing: SeedEntry[] | null
): SeedEntry[] {
  const first = services[0]?.title ?? 'our core service'
  const venue = ['Restaurant', 'Local', 'Hospitality', 'Travel', 'Events', 'Event'].includes(
    category
  )
  const product = [
    'SaaS',
    'Product',
    'Technology',
    'Creative',
    'Portfolio',
    'Editorial',
    'Blog'
  ].includes(category)
  if (venue) {
    return [
      {
        title: `How do I book with ${brand}?`,
        body: `Use the contact page or email ${email} with your preferred date and number of guests. We confirm availability within one working day.`
      },
      {
        title: 'Do you cater for dietary needs or groups?',
        body: 'Yes — let us know when you enquire and the team will share suitable options and any group arrangements in advance.'
      },
      {
        title: 'Where are you and when can I visit?',
        body: `You will find us in ${location}. Full opening hours, directions and parking details are included with every booking confirmation.`
      }
    ]
  }
  if (product) {
    return [
      {
        title: `What does ${first} include?`,
        body: services[0]?.body
          ? `${services[0].body} Every engagement is scoped in writing so you know exactly what you are getting.`
          : 'Every engagement is scoped in writing so you know exactly what is included before work begins.'
      },
      {
        title: 'How quickly can we start?',
        body: `Most projects with ${brand} begin within one to two weeks of our first conversation. Urgent timelines can often be accommodated — just ask.`
      },
      {
        title: 'How do we stay in touch?',
        body: `Email ${email} and a real person from the team replies within one business day. You will also have a direct contact for the duration of the work.`
      }
    ]
  }
  const priceAnswer = pricing
    ? `Most clients start with the ${String(pricing[1]?.title ?? 'Professional').toLowerCase()} option at ${String(pricing[1]?.meta ?? 'a fixed fee')}. After a short conversation we send a fixed written quote with no obligation.`
    : `We agree a fixed written quote after a short conversation about scope and timing, so there are no surprises later.`
  return [
    {
      title: `What happens after I contact ${brand}?`,
      body: `We reply within one business day, arrange a short discovery call and send a clear proposal. There is no obligation until you are happy with the scope.`
    },
    {
      title: `What does ${first} involve?`,
      body: services[0]?.body
        ? `${services[0].body} We confirm exactly what is included in the proposal before any work begins.`
        : 'We confirm exactly what is included in the proposal before any work begins.'
    },
    {
      title: 'How is pricing decided?',
      body: priceAnswer
    }
  ]
}

function contactEntries(template: SeedTemplate): SeedEntry[] {
  const slug = template.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .slice(0, 22)
  const email = `hello@${slug}.example`
  const location = categoryLocation(template.category)
  const digits = String(1000 + ((template.name.length * 379) % 8999))
  const phone = `+44 20 7946 ${digits}`
  const street = `${12 + (template.name.charCodeAt(0) % 40)} ${template.category.split(' ')[0]} Street`
  return [
    {
      title: 'Email',
      meta: email,
      body: 'We reply within one business day.'
    },
    {
      title: 'Phone',
      meta: phone,
      body: 'Monday to Friday, 9am–5pm.'
    },
    {
      title: 'Visit',
      meta: `${street}, ${location}`,
      body: 'By appointment — book a time that suits you.'
    }
  ]
}

const TEAM_ROSTER = [
  { name: 'Ava Thompson', role: 'Founder & Director', image: 'photo-1534528741775-53994a69daeb' },
  { name: 'James Okoro', role: 'Senior Lead', image: 'photo-1500648767791-00dcc994a43e' },
  { name: 'Sofia Marín', role: 'Operations Manager', image: 'photo-1531123897727-8f129e1688ce' },
  { name: 'Daniel Whitfield', role: 'Client Partner', image: 'photo-1506794778202-cad84cf45f1d' },
  { name: 'Priya Sharma', role: 'Strategy Lead', image: 'photo-1524504388940-b1c1722653e1' },
  { name: 'Noah Bergström', role: 'Head of Delivery', image: 'photo-1507003211169-0a1dd7228f2d' }
]

const PARTNERS_BY_CATEGORY: Record<string, string[]> = {
  Agency: ['Aster Studio', 'Good Measure', 'Northline'],
  Agriculture: ['Hearth & Field', 'Meadow Co-op', 'Rowan Farm'],
  Architecture: ['Bower Works', 'Fieldhouse', 'Northline'],
  'Beauty & Wellness': ['Forme Studio', 'Still Room', 'The Well House'],
  Blog: ['Margin Journal', 'Field Notes', 'Sunday Paper'],
  Business: ['Northline', 'Meridian Works', 'Fielding & Co.'],
  Construction: ['Groundwork', 'Site & Stone', 'Northfield Build'],
  Consulting: ['Meridian Works', 'Northstar', 'Fielding & Co.'],
  Creative: ['Type Dept.', 'Common Practice', 'Bower Works'],
  Editorial: ['Margin Journal', 'Longform', 'Field Notes'],
  Education: ['Open Classroom', 'Learning Works', 'Little North'],
  Event: ['Common Thread', 'Assembly House', 'Grounded'],
  Events: ['Common Thread', 'Assembly House', 'Grounded'],
  Finance: ['Ledger House', 'Northmark', 'Rowan Capital'],
  Fitness: ['Form Club', 'Northside', 'Stillwater'],
  Healthcare: ['Grove Health', 'Wellfield', 'Common Health'],
  Hospitality: ['Off Hours', 'Alder & Ash', 'The Meridian'],
  Legal: ['Northrow', 'Fielding & Co.', 'Common Counsel'],
  Local: ['Good Measure', 'Oak & Salt', 'Local Standard'],
  Music: ['Signal Room', 'Room Twelve', 'People & Noise'],
  Nonprofit: ['Community Roots', 'Bristol Green', 'Neighbourhood Fund'],
  Portfolio: ['Aster Studio', 'Fieldwork', 'Common Practice'],
  Product: ['Ledgerly', 'Northstar', 'Thread Works'],
  'Real Estate': ['Hearth & Home', 'Common Ground', 'Highstead'],
  Restaurant: ['Oak & Salt', 'Fieldhouse', 'The Almanac'],
  Retail: ['Forme Goods', 'Bramble', 'Curio House'],
  SaaS: ['Northstar', 'Ledgerly', 'Frame Works'],
  Technology: ['Northstar', 'Meridian Works', 'Fieldwork'],
  Travel: ['Elsewhere', 'Field Notes', 'Luma Journeys']
}

function categoryPartners(category: string): SeedEntry[] {
  return (PARTNERS_BY_CATEGORY[category] ?? ['Northline', 'Fieldwork', 'Common Practice']).map(
    (title) => ({ title })
  )
}

function teamEntries(index: number, category: string): SeedEntry[] {
  return Array.from({ length: 3 }, (_, offset) => {
    const person = TEAM_ROSTER[(index + offset) % TEAM_ROSTER.length]
    return {
      title: person.name,
      meta: offset === 0 ? person.role : `${person.role}, ${category}`,
      image: `https://images.unsplash.com/${person.image}?auto=format&fit=crop&w=900&h=1050&q=82`,
      body:
        offset === 0
          ? `Leads the practice and stays close to every client engagement from first call to handover.`
          : `Works directly with clients to keep projects clear, on time and focused on the outcome.`
    }
  })
}

/** Expand each starter into a real site structure while preserving authored sections. */
function expandTemplate(template: SeedTemplate): SeedTemplate {
  if (!Array.isArray(template.data)) return template
  // Templates are fictional, fully written demonstrations. Customers replace
  // the sample brand, people, proof and prices with their own information.
  const source = template.data.map((node) => {
    if (node.type === 'logos') {
      const logoContent =
        template.category === 'Real Estate'
          ? 'Local hearts. Coastal knowledge.'
          : template.category === 'Restaurant'
            ? 'Freshly made. Never boring.'
            : 'Selected collaborators'
      const logoEntries: string[] | null =
        template.category === 'Real Estate'
          ? ['Neighborhood insight', 'Straight answers', 'People in your corner']
          : template.category === 'Restaurant'
            ? ['Made fresh daily', 'Bright, real ingredients', 'A bowl built your way']
            : null
      return {
        ...node,
        props: {
          ...node.props,
          content: logoContent,
          entries: logoEntries
            ? logoEntries.map((title) => ({ title }))
            : categoryPartners(template.category)
        }
      }
    }
    if (node.type === 'steps' && Array.isArray(node.props.entries)) {
      // The renderer adds its own STEP 01 label; strip any authored numbering.
      return {
        ...node,
        props: {
          ...node.props,
          entries: (node.props.entries as SeedEntry[]).map((entry) => ({
            ...entry,
            title: (entry.title ?? '').replace(/^\d+\s*[·.\-–—]?\s*/, '') || 'Step'
          }))
        }
      }
    }
    return node
  })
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
          mediaSide: templateMediaSide(template.category)
        }
      }
    : undefined
  const footer = source.find((node) => node.type === 'footer')
  const authoredCta = source.find((node) => node.type === 'cta')
  const brand = textProp(nav, 'content') || template.name
  const regular = source.filter((node) => !['navbar', 'hero', 'footer', 'cta'].includes(node.type))
  const shell = (pageNumber: number, body: SeedNode[]) => [
    ...(nav
      ? [
          rewriteNavigation(
            nav,
            `p${pageNumber}-nav`,
            templateAccentColor(template.category),
            brand,
            template.category
          )
        ]
      : []),
    ...pageNodes(template, body, pageNumber),
    ...(footer
      ? [
          rewriteNavigation(
            footer,
            `p${pageNumber}-footer`,
            templateAccentColor(template.category),
            brand,
            template.category
          )
        ]
      : [])
  ]
  const pageHero = (pageNumber: number, title: string, subtitle: string): SeedNode | null => {
    if (!hero) return null
    const props = Object.fromEntries(
      Object.entries(hero.props).filter(([key]) => key !== 'src' && key !== 'alt')
    ) as SeedProps
    const pageImages = categoryArt(template.category)
    delete props.label
    delete props.href
    return {
      ...hero,
      id: `p${pageNumber}-hero`,
      props: {
        ...props,
        content: title,
        subtitle,
        eyebrow: template.category,
        tone: 'default',
        src: pageImages[(pageNumber - 2) % pageImages.length],
        alt: `${brand}: ${title}`,
        heroLayout: ['Architecture', 'Creative', 'Editorial', 'Portfolio'].includes(
          template.category
        )
          ? 'editorial'
          : 'split',
        mediaSide: pageNumber % 2 === 0 ? 'right' : 'left'
      }
    }
  }

  const serviceTitles: Record<string, string> = {
    Agency: 'Strategy, identity and digital experiences',
    Agriculture: 'A better way to grow',
    Architecture: 'Design for the way people live and work',
    'Beauty & Wellness': 'Care, treatments and time to reset',
    Blog: 'Ideas worth returning to',
    Business: 'A stronger way to run the business',
    Construction: 'Built carefully, from first plan to finish',
    Consulting: 'Advisory built around your next move',
    Creative: 'Brand, campaign and digital work',
    Editorial: 'Stories, reporting and new perspectives',
    Education: 'Learning paths for every stage',
    Event: 'A gathering with a point of view',
    Events: 'Events made to bring people together',
    Finance: 'A clearer view of your finances',
    Fitness: 'Training that fits real life',
    Healthcare: 'Care that meets you where you are',
    Hospitality: 'Stay, dine and experience more',
    Legal: 'Counsel for complex decisions',
    Local: 'Good food, made close to home',
    Music: 'Music, production and live shows',
    Nonprofit: 'Practical ways to make a difference',
    Portfolio: 'Selected work and capabilities',
    Product: 'Tools for a more considered workflow',
    Restaurant: 'The menu and the moments around it',
    Retail: 'Objects chosen to last',
    'Real Estate': 'Find a place that fits',
    SaaS: 'Tools for the work ahead',
    Technology: 'Technology, made useful',
    Travel: 'Find your next destination'
  }
  const servicesTitle = serviceTitles[template.category] ?? `What ${template.name} can do for you`
  const pageIntroductions: Record<string, { about: string; services: string }> = {
    Agency: {
      about:
        'We bring strategy, design and technology together to make brands easier to choose and remember.',
      services:
        'From a sharper position to a complete digital experience, make every part of the brand work harder.'
    },
    Agriculture: {
      about:
        'Good growing begins with healthy soil, patient observation and a close relationship with the land.',
      services: 'Explore seasonal produce, farm visits and practical ways to support local growing.'
    },
    Architecture: {
      about: 'We pay close attention to place, material and the people who will use every space.',
      services:
        'From the first sketch to the final detail, each stage keeps people and place in view.'
    },
    'Beauty & Wellness': {
      about: 'A thoughtful approach to wellbeing starts with listening and making room to reset.',
      services: 'Explore treatments and care designed to help you feel more like yourself.'
    },
    Blog: {
      about:
        'An independent journal for people who want to look beyond the obvious and stay curious.',
      services: 'Read the latest essays, browse the archive and get new stories in your inbox.'
    },
    Business: {
      about:
        'Practical commercial thinking for owners who want to build a more resilient business.',
      services:
        'Get focused support with planning, operations and the decisions that move a company forward.'
    },
    Construction: {
      about:
        'A hands-on building team with a respect for good materials, clean sites and clear communication.',
      services:
        'Plan a renovation, extension or new build with the right people involved from the start.'
    },
    Consulting: {
      about: 'We help teams turn difficult choices into clear, practical next steps.',
      services: 'Bring us the question, constraint or opportunity your team is working through.'
    },
    Creative: {
      about:
        'A close-knit creative practice shaping distinctive identities and useful digital experiences.',
      services:
        'Build a brand system, launch a campaign or make a digital product easier to understand.'
    },
    Editorial: {
      about:
        'Independent reporting and considered writing that give complex subjects the space they deserve.',
      services: 'Explore current stories, recurring columns and the archive by subject.'
    },
    Education: {
      about: 'Good learning meets people where they are and gives them room to keep moving.',
      services: 'Find a learning path, programme or resource that fits your goals.'
    },
    Event: {
      about:
        'A gathering for curious people, built around generous conversations and ideas worth carrying home.',
      services: 'Find the programme, speakers and practical information for your visit.'
    },
    Events: {
      about:
        'We bring thoughtful production and a strong sense of place to gatherings of every size.',
      services: 'Explore planning, production and on-the-day support for your next event.'
    },
    Finance: {
      about: 'Clear advice and steady planning make financial decisions easier to navigate.',
      services: 'Compare the support available for your personal or business finances.'
    },
    Fitness: {
      about: 'A welcoming training space for people who want to get stronger and keep showing up.',
      services: 'Choose coached sessions, small-group training or a flexible membership.'
    },
    Healthcare: {
      about:
        'Our approach begins with listening, clear information and a plan that fits the person.',
      services: 'Explore care options and find the right place to begin.'
    },
    Hospitality: {
      about: 'We make room for memorable stays, shared meals and time well spent.',
      services: 'Plan your visit, discover what is on offer and make it your own.'
    },
    Legal: {
      about: 'We make complex decisions easier to navigate with clear advice and steady support.',
      services: 'Find counsel for the questions and decisions in front of you.'
    },
    Local: {
      about:
        'A neighborhood kitchen serving seasonal food, carefully sourced and made with generosity.',
      services: 'See what is cooking, find the opening hours and book a table.'
    },
    Music: {
      about:
        'An independent studio and live collective built around collaboration, craft and a good room sound.',
      services: 'Explore recording, production and upcoming shows.'
    },
    Nonprofit: {
      about:
        'Our work starts with neighbors and grows through practical support, trusted partners and visible progress.',
      services: 'Give time, connect with partners or support the local work in a way that fits.'
    },
    Portfolio: {
      about: 'A considered process connects each project to the people and problems behind it.',
      services: 'Explore the capabilities and collaborations behind selected work.'
    },
    Product: {
      about: 'A small product team making everyday work easier to see, organize and finish.',
      services: 'See what the product does, how it fits your workflow and where to begin.'
    },
    Restaurant: {
      about: 'We bring thoughtful cooking, good ingredients and a welcoming room together.',
      services: 'See what is on the menu and plan your next visit.'
    },
    Retail: {
      about: 'A considered collection of useful, well-made objects from independent makers.',
      services: 'Browse the collection, learn about the makers and find the shop.'
    },
    'Real Estate': {
      about: 'The right move starts with understanding what home needs to mean for you.',
      services: 'Explore places, guidance and next steps for your move.'
    },
    SaaS: {
      about: 'We make complex work easier to understand, coordinate and move forward.',
      services: 'See how the platform fits the work your team needs to do.'
    },
    Technology: {
      about: 'We focus on making useful technology easier to understand and put to work.',
      services: 'Explore the products and support available for your next project.'
    },
    Travel: {
      about: 'We help turn the places you are curious about into trips you can look forward to.',
      services: 'Browse destinations and find the details for your next journey.'
    }
  }
  const introductions = pageIntroductions[template.category]
  const aboutTitles: Record<string, string> = {
    Agency: 'A brand is more than a mark',
    Agriculture: 'The land sets the pace',
    Architecture: 'A practice shaped by place',
    'Beauty & Wellness': 'Care begins by listening',
    Blog: 'Curiosity, without the noise',
    Business: 'Clear thinking for the next chapter',
    Construction: 'Good work starts before the first brick',
    Consulting: 'Close to the decisions that matter',
    Creative: 'A point of view, made tangible',
    Editorial: 'Room for a closer look',
    Education: 'Learning built around real lives',
    Event: 'Ideas are better shared in person',
    Events: 'Make people feel part of it',
    Finance: 'A more human view of money',
    Fitness: 'Strength grows through consistency',
    Healthcare: 'The person comes first',
    Hospitality: 'The details make the stay',
    Legal: 'Make the difficult feel navigable',
    Local: 'Good things happen around the table',
    Music: 'Make something worth hearing',
    Nonprofit: 'Change starts close to home',
    Portfolio: 'The thinking behind the work',
    Product: 'Make the complex feel clear',
    'Real Estate': 'A place to build your next chapter',
    Restaurant: 'A good meal begins with good choices',
    Retail: 'Objects with a life beyond the shelf',
    SaaS: 'Tools should make the work feel lighter',
    Technology: 'Useful by design',
    Travel: 'Go beyond the itinerary'
  }
  const location = categoryLocation(template.category)
  const art = categoryArt(template.category)
  const heroPhoto = templatePhoto(template.category)
  const heroArtIndex = art.findIndex((photo) =>
    heroPhoto.includes(photo.split('/').pop()?.split('?')[0] ?? '')
  )
  const splitArtIndex = heroArtIndex === 0 ? 1 : 0
  const homeGalleryArt = art.filter((_, index) => index !== heroArtIndex && index !== splitArtIndex)

  const featureNode = regular.find((node) => node.type === 'features')
  const featureEntries = (
    Array.isArray(featureNode?.props.entries) ? featureNode?.props.entries : []
  ) as SeedEntry[]
  const listNode = regular.find(
    (node) => node.type === 'list' && Array.isArray((node.props as { items?: unknown }).items)
  )
  const rawListItems = (listNode?.props as { items?: unknown } | undefined)?.items
  const listItems = (Array.isArray(rawListItems) ? rawListItems : []) as string[]
  const derivedServices: { title: string; body: string }[] =
    featureEntries.length > 0
      ? featureEntries.slice(0, 3).map((entry) => ({
          title: entry.title ?? 'Core service',
          body: entry.body ?? ''
        }))
      : listItems.length > 0
        ? listItems.slice(0, 3).map((item) => {
            const [titlePart, ...rest] = item.split(/—|·/)
            return {
              title: titlePart.trim().slice(0, 60),
              body: rest.join('—').trim()
            }
          })
        : [
            {
              title: 'Consultation',
              body: `A focused conversation about what you need from ${brand}.`
            },
            { title: 'Clear plan', body: 'A written proposal with scope, timeline and price.' },
            { title: 'Delivery', body: 'Careful execution with updates at every stage.' }
          ]

  const authoredPricing = regular.find((node) => node.type === 'pricing')
  const pricing = categoryPricing(template.category, derivedServices, brand)

  const existingSplit = regular.find((node) => node.type === 'split')
  const categorySplit =
    template.category === 'Real Estate'
      ? {
          eyebrow: 'A better way home',
          content: 'A place you love. People you trust.',
          subtitle:
            'There’s something about life by the water. The light, the pace, the feeling that you’re exactly where you’re meant to be. We bring a local perspective and steady guidance to your next move.',
          items: ['Neighborhood insight', 'Personal guidance', 'Your next chapter']
        }
      : template.category === 'Restaurant'
        ? {
            eyebrow: 'You’re the main ingredient',
            content: 'Your bowl. Your rules.',
            subtitle:
              'Start with a base. Add your kind of protein. Pile on the color, then finish with something delicious.',
            items: ['A good foundation', 'A little staying power', 'All the colorful things']
          }
        : null
  const splitNode: SeedNode = existingSplit
    ? {
        ...existingSplit,
        props: {
          ...existingSplit.props,
          src: art[splitArtIndex],
          alt: `${brand} in ${template.category.toLowerCase()}`
        }
      }
    : {
        id: 'gen-split',
        type: 'split',
        props: {
          eyebrow: categorySplit?.eyebrow ?? `Why ${brand}`,
          content: categorySplit?.content ?? servicesTitle,
          subtitle:
            categorySplit?.subtitle ??
            introductions?.about ??
            `A considered approach to ${template.category.toLowerCase()} work, built around your goals.`,
          items:
            categorySplit?.items ?? derivedServices.map((service) => service.title).slice(0, 3),
          label: template.category === 'Restaurant' ? 'Build your bowl' : 'Explore all services',
          href: template.category === 'Restaurant' ? '/build' : '/services',
          src: art[splitArtIndex],
          alt: `${brand} preview`,
          mediaSide: templateMediaSide(template.category),
          tone: 'default'
        }
      }

  const existingFeatures = featureNode
  const featuresNode: SeedNode = existingFeatures ?? {
    id: 'gen-features',
    type: 'features',
    props: {
      eyebrow: 'What we do',
      content: `How ${brand} can help`,
      subtitle: introductions?.services ?? 'Focused services for the work ahead.',
      entries: derivedServices.map((service) => ({
        title: service.title,
        body: service.body || `Thoughtfully delivered by the ${brand} team.`
      })),
      tone: 'default'
    }
  }

  const statsNode: SeedNode = regular.find((node) => node.type === 'stats') ?? {
    id: 'gen-stats',
    type: 'stats',
    props: {
      content: 'The work, in a few numbers',
      entries: categoryMetrics(template.category),
      tone: 'default'
    }
  }
  const testimonialNode: SeedNode = regular.find((node) => node.type === 'testimonials') ?? {
    id: 'gen-testimonials',
    type: 'testimonials',
    props: {
      eyebrow: 'Kind words',
      content: 'Good work is felt in the details',
      subtitle: 'A few notes from people who have worked with us.',
      entries: [
        {
          title: 'Maya R.',
          meta: 'Founder, Fieldwork Studio',
          body: 'They understood what we were trying to build before we had the words for it. Every detail feels considered, and the result has made our next chapter much easier to explain.'
        },
        {
          title: 'Thomas K.',
          meta: 'Director, Northline Collective',
          body: 'A thoughtful process, honest advice and a level of craft we could see in every round. We left with something that feels unmistakably ours.'
        },
        {
          title: 'Amina S.',
          meta: 'Owner, Common Ground',
          body: 'The team made a complicated project feel clear. We knew what was happening, why it mattered and what the next step would be.'
        }
      ],
      tone: 'default'
    }
  }
  const teamNode: SeedNode = regular.find((node) => node.type === 'team') ?? {
    id: 'gen-team',
    type: 'team',
    props: {
      eyebrow: 'The people behind the work',
      content: 'Small team. Close attention.',
      subtitle: 'You work directly with the people shaping and delivering your project.',
      entries: teamEntries(template.name.length, template.category),
      tone: 'default'
    }
  }

  const existingGallery = regular.find((node) => node.type === 'gallery')
  const visualCategories = new Set([
    'Agency',
    'Agriculture',
    'Architecture',
    'Beauty & Wellness',
    'Construction',
    'Creative',
    'Education',
    'Event',
    'Events',
    'Hospitality',
    'Local',
    'Music',
    'Nonprofit',
    'Portfolio',
    'Product',
    'Real Estate',
    'Restaurant',
    'Retail',
    'SaaS',
    'Technology',
    'Travel'
  ])
  const galleryNode: SeedNode | null =
    existingGallery ??
    (visualCategories.has(template.category)
      ? {
          id: 'gen-gallery',
          type: 'gallery',
          props: {
            content:
              template.category === 'Real Estate'
                ? 'Coast living, considered.'
                : template.category === 'Restaurant'
                  ? 'Bright ingredients. Made fresh.'
                  : 'A closer look at the work',
            subtitle:
              template.category === 'Real Estate'
                ? 'From the first light over the water to the streets you will come to know.'
                : template.category === 'Restaurant'
                  ? 'A little color, a little crunch and plenty of good energy.'
                  : 'People, places and details that shape the work.',
            items:
              template.category === 'Real Estate'
                ? [
                    'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1400&q=82',
                    'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1400&q=82',
                    'https://images.unsplash.com/photo-1519046904884-53103b34b206?auto=format&fit=crop&w=1400&q=82'
                  ]
                : template.category === 'Restaurant'
                  ? [
                      'https://images.unsplash.com/photo-1512621776951-a57141f2eefd?auto=format&fit=crop&w=1400&q=82',
                      'https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=1400&q=82',
                      'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=1400&q=82'
                    ]
                  : homeGalleryArt,
            imageAlts:
              template.category === 'Nonprofit'
                ? [
                    'A volunteer welcoming neighbors at a community event',
                    'Children playing together in a neighborhood garden'
                  ]
                : [
                    `A scene from ${brand}'s ${template.category.toLowerCase()} work`,
                    `${brand} and the people behind the work`
                  ],
            tone: 'default'
          }
        }
      : null)

  const existingSteps = regular.find((node) => node.type === 'steps')
  const stepsNode: SeedNode = existingSteps ?? {
    id: 'gen-steps',
    type: 'steps',
    props: {
      eyebrow: 'How it works',
      content: 'A clear path from first conversation to handover',
      entries: categorySteps(template.category, brand, location),
      tone: 'default'
    }
  }

  const cta: SeedNode = authoredCta
    ? {
        ...authoredCta,
        props: {
          ...authoredCta.props,
          tone:
            template.category === 'Real Estate'
              ? 'dark'
              : template.category === 'Restaurant'
                ? 'muted'
                : 'tone' in authoredCta.props && typeof authoredCta.props.tone === 'string'
                  ? authoredCta.props.tone
                  : 'default'
        }
      }
    : {
        id: 'gen-cta',
        type: 'cta',
        props: {
          eyebrow: 'Next step',
          content: `Ready to talk to ${brand}?`,
          subtitle: 'Tell us what you are planning and we can work out a useful next step.',
          label: 'Get in touch',
          href: '/contact',
          align: 'center',
          tone: 'gradient'
        }
      }

  // Compose from authored content and useful service structure. The theme never
  // manufactures customer proof, performance claims or price points.
  const priority = [
    'announcement',
    'logos',
    'stats',
    'split',
    'features',
    'image',
    'gallery',
    'list',
    'text',
    'heading',
    'video',
    'steps',
    'quote',
    'testimonials',
    'divider',
    'spacer',
    'contact'
  ]
  const extrasByType: Record<string, SeedNode[]> = {
    stats:
      regular.some((node) => node.type === 'stats') ||
      ['Real Estate', 'Restaurant'].includes(template.category)
        ? []
        : [statsNode],
    split: existingSplit ? [] : [splitNode],
    features: existingFeatures ? [] : [featuresNode],
    gallery: existingGallery ? [] : galleryNode ? [galleryNode] : [],
    steps: existingSteps ? [] : [stepsNode]
  }
  const orderedRegular: SeedNode[] = priority.flatMap((type) => {
    const sourced = regular.filter(
      (node) => node.type === type && !['pricing', 'faq', 'team'].includes(node.type)
    )
    if (sourced.length > 0) return sourced
    return extrasByType[type] ?? []
  })
  const remaining = regular.filter(
    (node) =>
      !priority.includes(node.type) &&
      !['faq', 'team'].includes(node.type) &&
      (node.type !== 'pricing' || Boolean(pricing || authoredPricing))
  )
  const homeSections = [...orderedRegular, ...remaining].filter(
    (node) =>
      !(['Real Estate', 'Restaurant'].includes(template.category) && node.type === 'steps') &&
      !(template.category === 'Restaurant' && node.type === 'logos') &&
      !(template.category === 'Restaurant' && node.type === 'testimonials') &&
      !(
        node.type === 'features' &&
        !existingSplit &&
        Boolean(existingFeatures) &&
        !['Real Estate', 'Restaurant'].includes(template.category)
      )
  )
  const proofNodes = regular.some((node) => node.type === 'testimonials' || node.type === 'quote')
    ? []
    : [testimonialNode]
  const homeBody = [hero, ...homeSections, ...proofNodes, cta].filter((node): node is SeedNode =>
    Boolean(node)
  )

  // About page: one page heading, a focused story and an invitation.
  const aboutSplit: SeedNode = {
    ...splitNode,
    id: 'p2-about-split',
    props: {
      ...splitNode.props,
      eyebrow: 'Our story',
      content: aboutTitles[template.category] ?? `The thinking behind ${brand}`,
      subtitle:
        introductions?.about ??
        `A closer look at the people and principles behind ${template.name}.`,
      items: derivedServices.map((service) => service.title).slice(0, 3),
      label: 'Talk to the team',
      href: '/contact',
      src: art[1],
      alt: `${brand} studio`,
      mediaSide: 'left',
      tone: 'default'
    }
  }
  const aboutBody: SeedNode[] = [
    pageHero(
      2,
      `About ${brand}`,
      introductions?.about ?? `A closer look at the people and principles behind ${brand}.`
    ),
    aboutSplit,
    teamNode,
    cta
  ].filter((node): node is SeedNode => Boolean(node))

  // Services page: what the work covers and how to start a conversation.
  const faqNode: SeedNode = regular.find((node) => node.type === 'faq') ?? {
    id: 'gen-faq',
    type: 'faq',
    props: {
      content: 'A few useful answers',
      entries: categoryFaqs(
        template.category,
        brand,
        derivedServices,
        location,
        `hello@${brand.toLowerCase().replace(/[^a-z0-9]+/g, '')}.example`,
        pricing
      ),
      tone: 'default'
    }
  }
  const pricingHeading: Record<string, [string, string, string, string]> = {
    Agency: [
      'Ways to work together',
      'A clear start for the work ahead',
      'Illustrative studio packages. We confirm scope and timing together.',
      'Discuss a project'
    ],
    Agriculture: [
      'Visit the farm',
      'A day close to the land',
      'Seasonal experiences and produce are planned around what is growing.',
      'Plan a farm visit'
    ],
    Architecture: [
      'Project services',
      'A considered path from sketch to space',
      'Example service fees; final scope follows an initial conversation.',
      'Discuss a project'
    ],
    'Beauty & Wellness': [
      'Treatments',
      'Make room for a reset',
      'Sample treatment prices. Confirm availability and details when booking.',
      'Book a treatment'
    ],
    Business: [
      'Advisory options',
      'Focused help for your next chapter',
      'Choose a useful starting point; scope is agreed before work begins.',
      'Talk with an advisor'
    ],
    Construction: [
      'Project services',
      'Build with a clear plan',
      'Example starting prices. Every site and scope is reviewed before a quote.',
      'Request a site visit'
    ],
    Consulting: [
      'Advisory options',
      'Make the next decision clearer',
      'Choose a focused starting point; scope is agreed before work begins.',
      'Book a consultation'
    ],
    Creative: [
      'Ways to work together',
      'Distinctive work, clearly scoped',
      'Example studio packages shaped around the brief.',
      'Discuss a project'
    ],
    Education: [
      'Programmes',
      'Find your next learning path',
      'Sample programme fees. Ask us about dates, access and support.',
      'Explore programmes'
    ],
    Fitness: [
      'Membership options',
      'Build a rhythm that lasts',
      'Sample monthly memberships. Ask the team which option fits your goals.',
      'Ask about membership'
    ],
    Hospitality: [
      'Stay options',
      'Choose the stay that suits you',
      'Example rates. Confirm current availability and seasonal pricing directly.',
      'Check availability'
    ],
    Music: [
      'Studio sessions',
      'Make room for the next track',
      'Example session rates. We confirm equipment and availability before booking.',
      'Enquire about a session'
    ],
    Product: [
      'Plans',
      'Choose the right way to begin',
      'Example subscription tiers. Compare the tools and support included.',
      'Explore the product'
    ],
    SaaS: [
      'Plans',
      'The right tools for your team',
      'Example subscription tiers. Review the plan that fits your team and workflow.',
      'See the platform'
    ],
    Technology: [
      'Engagements',
      'Useful technology, scoped clearly',
      'Example starting fees. We confirm the technical scope before work begins.',
      'Discuss your project'
    ]
  }
  const [pricingEyebrow, pricingTitle, pricingSubtitle, pricingAction] = pricingHeading[
    template.category
  ] ?? [
    'Ways to work together',
    'A clear place to start',
    'Illustrative options. We confirm scope and details before you commit.',
    'Ask about this option'
  ]
  const pricingNode: SeedNode | null = pricing
    ? {
        ...(authoredPricing ?? { id: 'gen-pricing', type: 'pricing' as const, props: {} }),
        id: 'gen-pricing',
        props: {
          ...(authoredPricing?.props ?? {}),
          eyebrow: pricingEyebrow,
          content: pricingTitle,
          subtitle: pricingSubtitle,
          entries: pricing,
          label: pricingAction,
          href: '/contact',
          tone: 'default'
        }
      }
    : (authoredPricing ?? null)

  const servicesBody: SeedNode[] = [
    pageHero(
      3,
      servicesTitle,
      introductions?.services ?? `Explore the ways ${brand} can support your next step.`
    ),
    featuresNode,
    stepsNode,
    ...(pricingNode ? [pricingNode] : []),
    faqNode,
    cta
  ].filter((node): node is SeedNode => Boolean(node))

  // Contact page: working enquiry form, with no invented business details.
  const contactExperience = CONTACT_EXPERIENCES[template.category]
  const contactBody: SeedNode[] = [
    pageHero(
      4,
      contactExperience?.heading ?? 'Start a conversation',
      contactExperience?.subtitle ??
        `Tell us a little about what you need and the ${brand} team will reply within one business day.`
    ),
    {
      id: 'p4-contact',
      type: 'contact',
      props: {
        eyebrow: 'Get in touch',
        content: contactExperience?.heading ?? 'Send us a message',
        subtitle:
          contactExperience?.subtitle ?? 'Share a few details and we will take it from there.',
        ...(contactExperience
          ? {
              formTitle: contactExperience.formTitle,
              subjectLabel: contactExperience.subjectLabel,
              messageLabel: contactExperience.messageLabel,
              submitLabel: contactExperience.submitLabel
            }
          : {}),
        entries: [],
        tone: 'default'
      }
    }
  ].filter((node): node is SeedNode => Boolean(node))

  const pages: SeedPage[] = [
    { path: '/', title: 'Home', nodes: shell(1, homeBody) },
    { path: '/about', title: 'About', nodes: shell(2, aboutBody) },
    { path: '/services', title: 'Services', nodes: shell(3, servicesBody) },
    { path: '/contact', title: 'Contact', nodes: shell(4, contactBody) }
  ]

  const categoryBlueprints = CATEGORY_PAGE_BLUEPRINTS[template.category]
  if (categoryBlueprints && !['Real Estate', 'Restaurant'].includes(template.category)) {
    const categoryPages: SeedPage[] = categoryBlueprints.map((blueprint, index) => {
      const pageNumber = 9 + index
      const pageBody: SeedNode[] = [
        pageHero(pageNumber, blueprint.heading, blueprint.subtitle)!,
        ...(blueprint.kind === 'gallery' && galleryNode
          ? [
              {
                ...galleryNode,
                id: `category-${index}-gallery`,
                props: {
                  ...galleryNode.props,
                  eyebrow: blueprint.title,
                  content: blueprint.sectionHeading,
                  subtitle: blueprint.sectionSubtitle,
                  items: categoryArt(template.category),
                  imageAlts: [
                    `${brand}: ${blueprint.sectionHeading}`,
                    `${brand}: ${blueprint.title}`,
                    `${brand}: selected work`
                  ]
                }
              }
            ]
          : []),
        ...(blueprint.kind === 'offerings'
          ? [
              {
                ...featuresNode,
                id: `category-${index}-offerings`,
                props: {
                  ...featuresNode.props,
                  eyebrow: blueprint.title,
                  content: blueprint.sectionHeading,
                  subtitle: blueprint.sectionSubtitle
                }
              },
              ...(pricingNode ? [{ ...pricingNode, id: `category-${index}-pricing` }] : [])
            ]
          : []),
        ...(blueprint.kind === 'process'
          ? [
              {
                ...stepsNode,
                id: `category-${index}-steps`,
                props: {
                  ...stepsNode.props,
                  eyebrow: blueprint.title,
                  content: blueprint.sectionHeading
                }
              },
              { ...faqNode, id: `category-${index}-faq` }
            ]
          : []),
        ...(blueprint.kind === 'people'
          ? [
              {
                ...teamNode,
                id: `category-${index}-people`,
                props: {
                  ...teamNode.props,
                  eyebrow: blueprint.title,
                  content: blueprint.sectionHeading,
                  subtitle: blueprint.sectionSubtitle
                }
              }
            ]
          : []),
        ...(blueprint.kind === 'faq' ? [{ ...faqNode, id: `category-${index}-faq` }] : []),
        {
          ...cta,
          id: `category-${index}-cta`,
          props: {
            ...cta.props,
            eyebrow: blueprint.title,
            content: `Ready to explore ${blueprint.title.toLowerCase()}?`,
            label: 'Talk with the team',
            href: '/contact'
          }
        }
      ]
      return { path: blueprint.path, title: blueprint.title, nodes: shell(pageNumber, pageBody) }
    })
    return { ...template, data: { pages: [...pages, ...categoryPages] } }
  }

  if (template.category === 'Real Estate') {
    const homesListingSection: SeedNode = {
      ...featuresNode,
      id: 'realty-homes-listings',
      props: {
        ...featuresNode.props,
        eyebrow: 'Available now',
        content: 'A few places to fall for.',
        subtitle:
          'Homes chosen for how they live, with the details you need to picture your next chapter.'
      }
    }
    const neighborhoodSection: SeedNode = {
      id: 'realty-neighborhoods',
      type: 'features',
      props: {
        content: 'One coastline. So many ways to call it home.',
        subtitle: 'Every neighborhood has a story. Start with the one that feels like yours.',
        eyebrow: 'Find your kind of coastal',
        tone: 'default',
        entries: [
          {
            title: 'La Jolla',
            meta: 'The coast',
            body: 'Ocean paths, village streets and everyday elegance.',
            image:
              'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1000&q=84'
          },
          {
            title: 'Del Mar',
            meta: 'The village',
            body: 'A quieter pace, wide beaches and room to breathe.',
            image:
              'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1000&q=84'
          },
          {
            title: 'Coronado',
            meta: 'The island',
            body: 'Historic charm, a close-knit feel and water in every direction.',
            image:
              'https://images.unsplash.com/photo-1498307833015-e7b400441eb8?auto=format&fit=crop&w=1000&q=84'
          },
          {
            title: 'Pacific Beach',
            meta: 'The boardwalk',
            body: 'Beach days, local cafés and an easygoing neighborhood rhythm.',
            image:
              'https://images.unsplash.com/photo-1519046904884-53103b34b206?auto=format&fit=crop&w=1000&q=84'
          }
        ]
      }
    }
    const valuationContact: SeedNode = {
      id: 'realty-valuation-form',
      type: 'contact',
      props: {
        content: 'Tell us about your home.',
        subtitle: 'A few details help our local team prepare a useful first conversation.',
        entries: [],
        tone: 'default'
      }
    }
    return {
      ...template,
      data: {
        pages: [
          { path: '/', title: 'Home', nodes: shell(1, homeBody) },
          {
            path: '/homes',
            title: 'Find a home',
            nodes: shell(5, [
              pageHero(
                5,
                'Coastal homes, considered.',
                'Browse a considered collection of homes across the San Diego coast.'
              )!,
              homesListingSection,
              {
                ...cta,
                id: 'realty-homes-cta',
                props: {
                  ...cta.props,
                  content: 'Looking for something particular?',
                  label: 'Tell us what home looks like',
                  href: '/contact'
                }
              }
            ])
          },
          {
            path: '/neighborhoods',
            title: 'Neighborhoods',
            nodes: shell(6, [
              pageHero(
                6,
                'Find your place on the coast.',
                'Get to know the communities, everyday rhythms and little details that make each neighborhood feel different.'
              )!,
              neighborhoodSection,
              {
                ...cta,
                id: 'realty-neighborhood-cta',
                props: {
                  ...cta.props,
                  content: 'Not sure where to start?',
                  label: 'Talk with a local guide',
                  href: '/contact'
                }
              }
            ])
          },
          {
            path: '/people',
            title: 'Our people',
            nodes: shell(7, [
              pageHero(
                7,
                'Good real estate starts with good relationships.',
                'Meet local guides who listen first and stay close through every next step.'
              )!,
              teamNode,
              {
                ...cta,
                id: 'realty-people-cta',
                props: {
                  ...cta.props,
                  content: 'Tell us where you hope to go.',
                  label: 'Meet your local guide',
                  href: '/contact'
                }
              }
            ])
          },
          {
            path: '/sell',
            title: 'Home valuation',
            nodes: shell(8, [
              pageHero(
                8,
                'What’s your coastal home worth?',
                'A thoughtful valuation starts with your home, your neighborhood and what comes next.'
              )!,
              {
                ...splitNode,
                id: 'realty-sell-story',
                props: {
                  ...splitNode.props,
                  eyebrow: 'Your home. Its next chapter.',
                  content: 'A clearer picture of your possibilities.',
                  subtitle:
                    'Get a complimentary first conversation with a local advisor. No pressure and no automated estimate.',
                  items: [
                    'Neighborhood-level perspective',
                    'A real person who knows the coast',
                    'A next step shaped around you'
                  ]
                }
              },
              valuationContact
            ])
          },
          { path: '/contact', title: 'Contact', nodes: shell(4, contactBody) }
        ]
      }
    }
  }

  if (template.category === 'Restaurant') {
    const locationsSection: SeedNode = {
      id: 'verde-locations',
      type: 'features',
      props: {
        content: 'Your neighborhood, a little greener.',
        subtitle: 'Four easygoing spots to find your next good bowl.',
        eyebrow: 'Rooted in Los Angeles',
        tone: 'default',
        entries: [
          {
            title: 'Silver Lake',
            meta: 'Eastside Los Angeles',
            body: '2910 Sunset Boulevard · Daily, 10am–9pm'
          },
          {
            title: 'Santa Monica',
            meta: 'Westside Los Angeles',
            body: '1425 Montana Avenue · Daily, 10am–9pm'
          },
          {
            title: 'Culver City',
            meta: 'Westside Los Angeles',
            body: '9300 Culver Boulevard · Daily, 10am–9pm'
          },
          {
            title: 'Downtown LA',
            meta: 'Central Los Angeles',
            body: '525 South Flower Street · Weekdays, 10am–8pm'
          }
        ]
      }
    }
    const bowlBuilder: SeedNode = {
      id: 'verde-bowl-builder',
      type: 'features',
      props: { variant: 'bowl-builder', tone: 'default' }
    }
    const perksSection: SeedNode = {
      id: 'verde-perks',
      type: 'features',
      props: {
        content: 'Good things grow here.',
        subtitle: 'A little extra goodness for the people who keep coming back.',
        eyebrow: 'Verde Perks',
        tone: 'muted',
        entries: [
          {
            title: 'First taste',
            body: 'Get the latest seasonal bowls and limited-time favorites.'
          },
          {
            title: 'Good local news',
            body: 'Hear about neighborhood events and community partners.'
          },
          {
            title: 'A little thank-you',
            body: 'Get member-only offers and a birthday treat from the team.'
          }
        ]
      }
    }
    return {
      ...template,
      data: {
        pages: [
          { path: '/', title: 'Home', nodes: shell(1, homeBody) },
          {
            path: '/menu',
            title: 'Our menu',
            nodes: shell(5, [
              pageHero(
                5,
                'Bright bowls. Fresh every day.',
                'Good ingredients, bold combinations and a menu made to fit your day.'
              )!,
              featuresNode,
              stepsNode,
              {
                ...cta,
                id: 'verde-menu-cta',
                props: {
                  ...cta.props,
                  content: 'Found your favorite?',
                  label: 'Find a Verde nearby',
                  href: '/locations'
                }
              }
            ])
          },
          {
            path: '/build',
            title: 'Build your bowl',
            nodes: shell(6, [
              pageHero(
                6,
                'Your bowl. Your rules.',
                'Pick a base, choose your protein and make it yours.'
              )!,
              bowlBuilder
            ])
          },
          {
            path: '/locations',
            title: 'Locations',
            nodes: shell(7, [
              pageHero(
                7,
                'A fresh bowl is close by.',
                'Drop in, pick up or make Verde part of your neighborhood routine.'
              )!,
              locationsSection,
              {
                ...cta,
                id: 'verde-location-cta',
                props: {
                  ...cta.props,
                  content: 'See you around the neighborhood.',
                  label: 'Ask us a question',
                  href: '/contact'
                }
              }
            ])
          },
          {
            path: '/perks',
            title: 'Verde Perks',
            nodes: shell(8, [
              pageHero(
                8,
                'Good things grow here.',
                'Fresh updates and a little extra goodness in your inbox.'
              )!,
              perksSection,
              {
                id: 'verde-perks-contact',
                type: 'contact',
                props: {
                  content: 'Join Verde Perks',
                  subtitle: 'Tell us where to send the good news.',
                  entries: [],
                  tone: 'default'
                }
              }
            ])
          },
          { path: '/contact', title: 'Contact', nodes: shell(4, contactBody) }
        ]
      }
    }
  }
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
