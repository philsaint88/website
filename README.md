# Next.js Website Builder

Full‑stack website builder built on Next.js App Router. Create and manage simple marketing sites with a drag‑and‑drop editor, authentication, subscriptions, and email workflows. The stack uses Next.js 16, React 19, Prisma ORM, NextAuth v5 (beta), Stripe, Tailwind CSS, Vitest, and Playwright.

## Description

This project provides:

- A drag‑and‑drop builder (powered by `@dnd-kit`) with a live preview and server‑side persistence
- Authentication with credentials (email + password), email verification, password reset, and JWT sessions
- Subscription management and Stripe Checkout integration
- Templates and plans to quickly scaffold content
- A simple dashboard for managing sites and subscriptions
- Modern tooling: TypeScript, ESLint 9 flat config, Tailwind CSS, and test suites (Vitest, Playwright)

Architecture highlights:

- App Router with server components and route handlers
- Prisma ORM models for users, sites, subscription plans, templates, and tokens
- NextAuth v5 beta root config in `src/auth.ts` exporting `auth()` and HTTP handlers
- Next.js 16 `proxy.ts` for protected routes, enforcing sign‑in on server
- Path aliases (`@/*`) for clean imports and maintainable structure

## Installation

Prerequisites:

- Node.js 18+ (recommended: Node 20+)
- A PostgreSQL database (or any Prisma‑supported DB) reachable via `DATABASE_URL`
- Stripe account for checkout and webhooks (optional until enabling subscriptions)
- SMTP credentials for sending verification and password reset emails (optional until enabling email workflows)

Setup:

```bash
# 1) Install dependencies
# NextAuth v5 beta with Next.js 16 may require legacy peer resolution
npm install --legacy-peer-deps

# 2) Create your environment file
cp .env.example .env
# Edit .env with your secrets (see Configuration section)

# 3) Apply database migrations and generate the Prisma client
npx prisma generate
npm run prisma:deploy

# 4) Seed initial data (plans, templates)
npm run prisma:seed

# 5) Typecheck to ensure the environment is healthy
npm run typecheck

# 6) Start development server
npm run dev
```

Project scripts:

- `npm run dev` — start Next.js dev server
- `npm run build` — production build
- `npm run start` — start production server
- `npm run typecheck` — run TypeScript type checking
- `npm run lint` — run ESLint (flat config)
- `npm run format` — format the repository with Prettier
- `npm run format:check` — verify formatting without writing (used in CI)
- `npm run test` — run Vitest unit tests
- `npm run test:watch` — watch mode for unit tests
- `npm run test:coverage` — run unit tests with a V8 coverage report (enforces thresholds)
- `npm run test:integration` — run route-handler integration tests against a disposable DB
- `npm run test:e2e` — run Playwright E2E tests
- `npm run prisma:generate` — generate Prisma client
- `npm run prisma:migrate` — create and apply a migration in development
- `npm run prisma:deploy` — apply committed migrations (CI / production)
- `npm run prisma:seed` — seed baseline data

## Testing

- **Unit tests** (`npm run test`, `npm run test:coverage`) run in Vitest with jsdom and
  cover validation schemas, authz helpers, rate limiting, mail, and builder node types.
- **Integration tests** (`npm run test:integration`) exercise route handlers against a real
  PostgreSQL database. Point `TEST_DATABASE_URL` at a **disposable** database (the suite
  truncates tables and self-skips when the variable is unset):
  ```bash
  TEST_DATABASE_URL="postgresql://…/qa" npx prisma migrate deploy
  TEST_DATABASE_URL="postgresql://…/qa" npm run test:integration
  ```
- **E2E tests** (`npm run test:e2e`) use Playwright and drive the running app. Install the
  browser once, seed the database, then run the suite (Playwright starts the dev server for you):
  ```bash
  npx playwright install chromium
  npm run prisma:seed          # creates test@example.com / password
  npm run test:e2e
  ```

Continuous integration (`.github/workflows/ci.yml`) runs typecheck → lint → format check → unit
tests → migrations → integration tests → build on every pull request, plus Playwright E2E against a
seeded Postgres service container.

## Usage

Start the app:

```bash
npm run dev
# open http://localhost:3000
```

Key flows:

- Home (`/`) — Entry point with links to sign in/up, builder, dashboard.
- Sign up (`/signup`) — Create an account, triggers a verification email.
- Verify email (`/verify-email?token=...`) — Confirms the account.
- Sign in (`/signin`) — Credentials login.
- Dashboard (`/dashboard`) — Shows current plan, sites list, publish status, and Stripe checkout buttons.
- Builder (`/builder`) — Drag items from Palette to Canvas, live preview saved server‑side, plus a History sidebar and Publish / Re‑publish / Unpublish controls.
- Preview (`/preview?site=...`) — Visual preview of a site’s node tree.
- Published site (`/[slug]`) — Public, read‑only rendering of the latest published snapshot (ISR, `revalidate = 60`). Reserved slugs are excluded via `src/lib/slug.ts`.

Publishing model:

- `publishSite` snapshots every page into an immutable `SiteVersion`, flips `Site.published`, and assigns a shareable unique `Site.slug` (`src/app/builder/actions.ts`).
- Draft edits do not affect the live site until the next publish; each publish increments the version number and the builder can "restore previous version" via `restoreVersion`.
- `unpublishSite` is immediate — the `/[slug]` route returns 404 once unpublished.
- Publish/unpublish call `revalidatePath` so changes appear without waiting for the ISR window.

Server‑side authentication example (Server Component):

```ts
import { auth } from '@/auth'
import { redirect } from 'next/navigation'

export default async function ProtectedPage() {
  const session = await auth()
  if (!session) redirect('/signin')
  return <div>Welcome {session.user?.email}</div>
}
```

Route handler example (API):

```ts
import { NextResponse } from 'next/server'
import { auth } from '@/auth'
import { prisma } from '@/lib/prisma'

export async function POST(req: Request) {
  const session = await auth()
  if (!session?.user?.email) {
    return NextResponse.redirect(new URL('/signin', process.env.AUTH_URL))
  }
  const body = await req.json()
  await prisma.site.create({ data: { name: body.name, ownerId: 'some-user-id' } })
  return NextResponse.json({ ok: true })
}
```

Next.js 16 proxy guard:

- Protected routes are enforced in `src/proxy.ts`, which exports the `proxy` handler and its `config.matcher`.
- This ensures server‑side checks before rendering protected pages.

## Features

- Drag‑and‑drop builder with live preview (Canvas, Palette, Preview components)
- Publish pipeline: immutable version snapshots, shareable `/[slug]` URLs with ISR, version history and restore
- Image uploads: the builder uploads to `POST /api/uploads` (validated on the client and server, magic‑byte checked) and stores an `Asset` record
- Authentication with NextAuth v5 beta (credentials, JWT sessions)
- Email verification and password reset flows (via `nodemailer`)
- Subscription plans and Stripe Checkout integration, with an idempotent webhook that tracks the full subscription lifecycle
- Plan‑based feature gating (the builder palette reads the user's active plan features)
- Prisma ORM with simple, extensible models
- Tailwind CSS UI with modern styles
- TypeScript, ESLint 9 flat config, Vitest unit tests, Playwright E2E tests
- Observability: structured JSON logs with per-request ids and countable business metrics (signup / publish / checkout)
- Light/dark theming driven by CSS-variable design tokens — a token swap, not a per-component rewrite
- Path alias support with `@/*`

## Billing

- Checkout is created in `src/app/api/stripe/create-checkout-session/route.ts`; it reuses the stored Stripe customer when present and carries `planId`/`userId` in session and subscription metadata.
- The webhook at `src/app/api/webhooks/stripe/route.ts` verifies the signature, then claims each event id in the `ProcessedWebhookEvent` table — a replay is a no‑op (unique‑constraint violation), and a failed handler releases the claim so Stripe retries.
- Handled events: `checkout.session.completed` (activate + store `stripeCustomerId`/`stripeSubscriptionId`), `customer.subscription.updated` (status + `currentPeriodEnd`), `customer.subscription.deleted` (→ `canceled`), `invoice.payment_failed` (→ `past_due`).
- Access checks live in `src/lib/billing.ts` (`isSubscriptionActive`, `getUserAllowedFeatures`); a lapsed period falls back to the free feature set.

## Builder blocks & templates

- **Block library** — ten block types ship out of the box: `heading`, `text`, `button`, `image`, `list`, `divider`, `spacer`, `quote`, `video` and `hero`. Adding one is a data change, not a new renderer/validator branch: `src/components/builder/types.ts` holds the flat `nodePropsSchema`, the `BLOCK_SPECS` table (label, icon, inspector fields, `premium` flag) and the `createNode` defaults, and the palette, inspector and validator all derive from it.
- **One renderer, four surfaces** — `src/components/builder/BlockView.tsx` renders every block for the editor canvas, the preview overlay, the preview page and the published `/<slug>` page through a `surface: 'editor' | 'published'` prop, so the surfaces can never drift. Video URLs are normalized to embed URLs by `toEmbedUrl` and never injected as third‑party iframes into the editor.
- **Spec‑driven inspector** — `src/components/builder/Inspector.tsx` renders controls from each block's `fields`, so every block type gets an editor for free.
- **Plans gate blocks** — `FREE_FEATURES` (`src/lib/billing.ts`) is derived from `FREE_BLOCK_TYPES`, i.e. every non‑premium block. `quote`, `video` and `hero` are premium, hidden from the free palette and unlocked by a paid plan.
- **Template library** — `prisma/seed.ts` seeds the Basic / Pro / Enterprise plans plus a set of templates (`Starter Landing`, `Personal Portfolio`, `Simple Blog Post`, `SaaS Product`, `Consultant Business`, `Conference Event`) assembled from the blocks. Applying a template at `/templates` validates its node tree with `nodeTreeSchema` and copies it into a new site.
- **Direct manipulation** — the canvas is a `@dnd-kit` sortable list: drag a block by its handle to reorder, or use the up/down, duplicate and remove controls in each block's toolbar. Duplicate copies the block (fresh id) directly below the original and selects it.
- **Inline on‑canvas editing** — blocks whose spec declares an `inline` field (`heading`, `text`, `button`, `quote`, `hero`) can be edited in place: double‑click a selected block to edit its primary text, `Enter` commits a single‑line value, `Escape` cancels, and clicking away commits. The editable region writes `textContent` (plain text only — no HTML/XSS surface) and leaves an unchanged edit untouched, so it never adds a phantom undo step. The client hook lives in its own `'use client'` module (`EditableText.tsx`) so `BlockView` stays a Server Component on published pages.
- **Responsive preview** — the preview overlay has a desktop / tablet / mobile toggle that frames the page at each breakpoint width.

## Design system

- **Tokens** — every color, radius and shadow is a CSS custom property declared once in `src/app/globals.css` (`:root` holds the dark values, `.light` overrides them) and exposed to Tailwind via `rgb(var(--token) / <alpha-value>)` in `tailwind.config.ts`. Utilities such as `bg-ink-950`, `text-slate-400`, `border-line/10`, `bg-surface/[0.03]` and `text-strong` all resolve through those variables, so **switching themes is a variable swap, not a per-component rewrite** — no component knows which theme is active. The only literal color is `text-white` on the fixed indigo→violet gradient buttons, which reads correctly in both themes.
- **Theming** — dark is the default and light is just the `.light` class on `<html>`. `themeScript` (`src/components/theme/theme.ts`) is inlined by the root layout and applies the persisted choice (`localStorage['foundry-theme']`) before first paint to avoid a flash. `<ThemeToggle>` (`src/components/theme/ThemeToggle.tsx`, mounted in `SiteHeader` and `AppHeader`) flips the class, updates the `theme-color` meta tag and persists the choice. Verified by `e2e/theme.spec.ts` (flip + persistence) and the light-theme pass of `e2e/a11y.spec.ts`.
- **Shared components** — `Button` / `ButtonLink` (`src/components/ui/Button.tsx`), `Logo` (`src/components/brand/Logo.tsx`), the header/nav shells `SiteHeader` / `AppHeader` / `AppNav`, and the builder UI under `src/components/builder/`. Component styles (`surface`, `glass`, `field`, `grid-lines`, `gradient-text`) live in the `@layer components` block of `globals.css`.

## Observability

Error tracking is **log-based** — there is no external tracker; the log stream is the source of truth.

- **Structured logging** — `src/lib/logger.ts` emits one JSON line per event (`{ level, time, event, …meta }`). `event` is a stable `snake_case` name and `Error` values are flattened to `name`/`message`/`stack`. Point your log drain at stdout/stderr and query by `event`.
- **Request ids** — `src/proxy.ts` guarantees an `x-request-id` on every matched request (reusing an inbound value or minting one), forwards it onto the request and echoes it back on the response. Handlers read it with `requestIdFromHeaders` (`src/lib/request-id.ts`) and attach it to their log lines, so a single failed webhook or checkout can be traced end to end.
- **Business metrics** — `recordMetric` (`src/lib/metrics.ts`) emits a countable `{"event":"metric","metric":"signup|publish|checkout","outcome":"success|failure"}` line. The register route, the publish action and the Stripe checkout route all call it, so each event's success rate is a log query.

## Configuration

Create `.env` and set:

```bash
# Required: Prisma database connection
DATABASE_URL="postgresql://user:password@host:port/dbname?schema=public"

# Required: Auth configuration
AUTH_SECRET="a-long-random-secret-at-least-16-chars"
AUTH_URL="http://localhost:3000"

# Email (verification / password reset)
SMTP_HOST="smtp.example.com"
SMTP_PORT="587"
SMTP_USER="apikey-or-username"
SMTP_PASS="smtp-password"
EMAIL_FROM="no-reply@example.com"

# Stripe (subscriptions)
STRIPE_SECRET_KEY="sk_live_or_test_..."
STRIPE_WEBHOOK_SECRET="whsec_..."
```

Notes:

- Environment: `AUTH_SECRET` and `DATABASE_URL` are validated at boot (`src/lib/env.ts`). The app refuses to start and names the offending variable if either is missing or invalid.
- Uploads: images are written to `public/uploads` by default and served at `/uploads/<key>`. Set `UPLOAD_DIR` to relocate them; that directory must still be reachable at `/uploads`. `POST /api/uploads` requires a session, enforces a 5 MB cap and a PNG/JPEG/WEBP/GIF allow‑list (client and server), and verifies the file's magic bytes before storing an `Asset` row. Swap the driver in `src/lib/storage.ts` for S3‑compatible object storage when running multiple instances.
- Prisma: Migrations are committed under `prisma/migrations/`. After changing the schema, create a migration with `npm run prisma:migrate` (development); apply the committed set with `npm run prisma:deploy` (CI / production), then run `npx prisma generate`.
- NextAuth v5 beta: Root config is in `src/auth.ts`, which exports `{ handlers, auth, signIn, signOut }`. API route at `src/app/api/auth/[...nextauth]/route.ts` re‑exports `handlers`.
- Proxy in Next 16: `src/proxy.ts` exports the `proxy` handler and `config.matcher` for protected paths. Adjust the matcher there as needed.
- TypeScript: Path alias `@/*` is defined in `tsconfig.json`. React 19 types are included.
- Lint: ESLint v9 flat config via `eslint.config.js`; run `npm run lint`.
- Format: Prettier via `.prettierrc.json`; run `npm run format` (or `npm run format:check`). ESLint's formatting rules are disabled with `eslint-config-prettier` so the two never fight.

## Operations

Production/scale features added in P3:

- **Background jobs** — email delivery is enqueued as a `Job` row (`src/lib/jobs.ts`) and processed with retry + exponential backoff. Run the long-lived worker with `npm run worker`, or call `GET/POST /api/jobs/process` from a cron with the `x-jobs-secret: <JOBS_SECRET>` header (or `Authorization: Bearer <JOBS_SECRET>`). Requires `JOBS_SECRET` (≥16 chars) for the HTTP endpoint.
- **Health checks** — `GET /api/health` is a liveness probe (no dependencies); `GET /api/ready` checks the database and returns `503` when unavailable.
- **Docker** — multi-stage `Dockerfile` (`runner`, `migrate`, `worker` targets) and `docker-compose.yml` (`db`, `migrate`, `app`, `worker`). `docker compose up --build` applies migrations, starts the app on `:3000`, and runs the worker. The Next build uses `output: 'standalone'`.
- **Storage & rate limiting** — set `STORAGE_DRIVER=s3` (+ `S3_*`) for S3-compatible uploads and `UPSTASH_REDIS_REST_URL/TOKEN` for shared rate limiting; both fall back to local disk / in-memory when unset (see `.env.example`).
- **Backups & restore** — `npm run db:backup` writes a timestamped custom-format dump to `./backups` (or `BACKUP_DIR`); restore with `RESTORE_CONFIRM=yes npm run db:restore -- backups/<file>.dump`. `npm run cleanup:assets` removes aged orphan uploads.
- **Audit log** — publish/unpublish/restore, domain changes, plan/template edits, role changes, impersonation and account deletion append rows to `AuditLog` (`src/lib/audit.ts`) and emit an `audit` log line.
- **Data export & site lifecycle** — `GET /api/account/export` returns a JSON attachment of the signed-in user's profile, sites, page data, publish history, asset metadata and subscription (no secrets; rate limited). Dashboard sites can be renamed or soft-deleted (`deletedAt`, unpublished, custom domain released) via `src/app/dashboard/actions.ts`.
- **Email & caching** — verification/password-reset emails include a branded HTML body plus a plain-text alternative (`src/lib/email-templates.ts`, all values escaped). Local uploads and `/placeholder.svg` are served with `Cache-Control: public, max-age=31536000, immutable`.
- **CI drills** — the workflow includes a **backup & restore drill** (migrate → seed → `db:backup` → drop schema → guarded `db:restore` → row-count check) and a Docker image build of the `runner` target.
- **Admin & RBAC** — `/admin` (Overview, Users, Plans, Templates, Audit log) is restricted to `ADMIN`/`SUPERADMIN`; role changes require `SUPERADMIN`, the last superadmin cannot be demoted, and support impersonation is audited, one-time and reversible. The seeded dev account (`test@example.com`) is a `SUPERADMIN`; promote any other account with:
  ```bash
  npm run admin:promote -- you@example.com
  ```
  Effective capabilities (role + active plan) are computed in `src/lib/capabilities.ts`.

## Contributing

We welcome contributions:

1. Fork the repository and create a feature branch (e.g., `feat/builder-improvements`).
2. Make changes following the existing code style and patterns (TypeScript, App Router, Prisma).
3. Run checks locally:
   - `npm run typecheck`
   - `npm run lint`
   - `npm run format:check`
   - `npm test`
   - `npm run test:e2e` (optional, requires Playwright browsers installed)
4. Open a pull request describing the changes and rationale.

Git hooks (installed automatically by `npm install` via the `prepare` script):

- `pre-commit` runs `lint-staged`, which formats and lint-fixes staged files (Prettier + `eslint --fix`), so commits are always formatted.
- `commit-msg` runs `commitlint`, enforcing [Conventional Commits](https://www.conventionalcommits.org/) (e.g. `feat: add X`, `fix: correct Y`).

Guidelines:

- Keep components and server logic small, well‑named, and typed.
- Follow security best practices (do not log secrets, use env vars).
- Update README and relevant docs for new features.

## License

No license file is present; the project is currently unlicensed for redistribution. If you intend to open‑source, add a `LICENSE` file (e.g., MIT) and update this section accordingly.
