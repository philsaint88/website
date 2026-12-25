# Roadmap: Demo → World-Class

Planning document for taking `nextjs-website-builder` from a working demo to a
production-grade product. Items are grouped into tiers by risk and dependency,
not by calendar time. Each item has explicit **acceptance criteria** so it can be
called done objectively.

**Legend**

- `P0` — blocking. Ship-stopper; security, correctness, or data-loss risk.
- `P1` — required for the product to be usable for real customers.
- `P2` — required for a team to work on it safely at speed.
- `P3` — polish and differentiation.
- `P4` — scale, operations, and enterprise readiness.

---

## Baseline: where the project is today

| Area          | State                                                                               |
| ------------- | ----------------------------------------------------------------------------------- |
| Framework     | Next.js 16 (App Router) + React 19, TypeScript strict                               |
| Data          | PostgreSQL via Prisma 5.18 — schema pushed with `db push`, **no migration history** |
| Auth          | NextAuth v5 beta, credentials + JWT, bcrypt                                         |
| Billing       | Stripe Checkout + one webhook event                                                 |
| UI            | Tailwind 3.4, custom dark design system                                             |
| Tests         | 1 Vitest unit test; Playwright script exists but **no config or `e2e/` dir**        |
| CI            | `.github/workflows/` exists but is **empty**                                        |
| Observability | `console.*` wrapper only                                                            |

### Known defects / debt found during audit

| #   | Issue                                                                                 | Location                                         |
| --- | ------------------------------------------------------------------------------------- | ------------------------------------------------ |
| D1  | Anonymous read of any site via `?site=<id>` (IDOR)                                    | `src/app/preview/page.tsx`                       |
| D2  | Email verification not enforced at login                                              | `src/auth.ts` (`authorize`)                      |
| D3  | No input validation; `zod` installed but unused                                       | all route handlers, `src/app/builder/actions.ts` |
| D4  | 14 silent `catch {}` / swallowed errors                                               | across `src/app/**`                              |
| D5  | No `error.tsx` / `not-found.tsx` / `loading.tsx`                                      | `src/app/**`                                     |
| D6  | No rate limiting; account enumeration on register                                     | `src/app/api/auth/register/route.ts`             |
| D7  | Signup fails (500) if SMTP is unavailable                                             | `src/app/api/auth/register/route.ts`             |
| D8  | No public publishing pipeline (core product feature)                                  | —                                                |
| D9  | Webhook not idempotent, ignores subscription lifecycle, never sets `currentPeriodEnd` | `src/app/api/webhooks/stripe/route.ts`           |
| D10 | No indexes on `Site.ownerId` / `Page.siteId`; no timestamps on `Site`/`Page`          | `prisma/schema.prisma`                           |
| D11 | `page.data` / `template.data` untyped (`as any`) into `Json`                          | builder, templates, actions                      |
| D12 | Env naming drift (`NEXTAUTH_*` vs `AUTH_SECRET`); no boot-time validation             | `README.md`, `.env*`                             |
| D13 | No CI, no formatter, no git hooks                                                     | repo root                                        |
| D14 | No error tracking, request IDs, or metrics                                            | `src/lib/logger.ts`                              |

---

## Tier 0 — Correctness & Security `P0`

### 0.1 Centralize authorization; close the IDOR

Today each surface re-implements ad-hoc ownership checks, and `/preview` has none.

- Introduce a single authorization module (e.g. `src/lib/authz.ts`) exposing
  `requireUser()`, `requireSiteOwner(siteId)`, `requireRole(role)`.
- Every site/page read or write goes through it. No handler queries
  `site`/`page` by id without an ownership assertion.
- Add `/preview` (and any future public route) to the `proxy.ts` matcher, and
  enforce ownership in the page itself — middleware is a convenience, not the gate.

**Acceptance criteria**

- [x] `/preview?site=<other-users-id>` returns 403/404 for a logged-in non-owner and redirects anonymous users to sign-in.
- [x] No route handler or server action reads `site`/`page` by id without `requireSiteOwner`.
- [x] `proxy.ts` matcher covers every authenticated route; enforced list is derived from one source of truth.

### 0.2 Enforce email verification

`authorize` ignores `emailVerified`, so the verification flow is decorative.

- Reject login when `emailVerified` is null; surface a "verify your email" message with a resend action.

**Acceptance criteria**

- [x] A freshly registered, unverified user cannot sign in.
- [x] After clicking the verification link, sign-in succeeds.
- [x] Sign-in failure for unverified accounts is indistinguishable from wrong-password for enumeration safety.

### 0.3 Validate every input with Zod

`zod@4` is a dependency and is used nowhere.

- Define schemas for: registration, forgot-password, reset-password, Stripe
  checkout, templates/apply, and the builder node tree (replacing `data as any`).
- Store the node-tree schema next to `NodeType` in `src/components/builder/types.ts`
  and parse on **save** and on **load**.

**Acceptance criteria**

- [x] No route handler touches `req.json()` without a schema parse.
- [x] Malformed builder payloads are rejected server-side, not persisted.
- [x] Password policy (min length, etc.) is enforced by schema and unit-tested.

### 0.4 Replace silent failures with real error handling

- Delete `catch {}`. Log with context and return typed errors.
- Add `src/app/error.tsx`, `global-error.tsx`, `not-found.tsx`, and
  `loading.tsx` (currently **none exist**).

**Acceptance criteria**

- [x] Zero empty catch blocks remain (`grep -r "catch {}"` is empty).
- [x] A thrown error in any route renders a styled error boundary, not a white screen.
- [x] A bad URL renders a branded 404.

### 0.5 Abuse protection

- Rate limit registration, login, and password reset (per IP + per account).
- Replace the `"Exists"` response with a neutral message + email-based recovery.

**Acceptance criteria**

- [x] Registering the same email twice returns an indistinguishable response from a new registration.
- [x] N rapid login attempts from one IP are throttled with `429`.

### 0.6 Auth & env hardening

- Standardize on `AUTH_SECRET` / `AUTH_URL`; fix `README.md`.
- Validate all env vars at boot (fail fast with a clear message).
- Move email sending out of the registration request path (see 4.1) or at minimum
  make it non-fatal.

**Acceptance criteria**

- [x] App refuses to boot with a missing/invalid required env var, naming the variable.
- [x] Registration succeeds even when SMTP is unreachable.

---

## Tier 1 — Make It a Real Product `P1`

### 1.1 Publishing pipeline (the core missing feature)

`Site.published` exists but nothing serves a published site.

- Publish action: snapshot the current page tree into an immutable
  `SiteVersion` (see 1.5) and flip `published`.
- Public route rendering the published snapshot (`/[slug]` or a dedicated host).
- Custom domains (map host → site) and a slug/`updatedAt`-based cache with
  revalidation on publish.

> Implemented via `/[slug]` (see `src/app/[slug]/page.tsx`), snapshots in
> `SiteVersion`, ISR (`revalidate = 60`) plus `revalidatePath` on publish and
> unpublish. Custom-domain mapping is still open.

**Acceptance criteria**

- [x] Publishing produces a shareable public URL that renders without auth.
- [x] Editing a draft does not change the live site until re-published.
- [x] Unpublishing removes public access immediately.

### 1.2 Adopt Prisma migrations

- Replace `db push` with `prisma migrate dev` and commit `prisma/migrations/`.
- Add `prisma migrate deploy` to the deploy path.
- Update `README.md` setup steps accordingly.

**Acceptance criteria**

- [x] `prisma/migrations/` is non-empty and committed.
- [x] A fresh clone can reach the current schema via `migrate deploy` alone.

### 1.3 Complete the billing lifecycle

Current webhook handles only `checkout.session.completed`.

- Store the Stripe `customerId` and `subscriptionId`.
- Handle `customer.subscription.updated` / `.deleted`, `invoice.payment_failed`.
- Populate `currentPeriodEnd`; expire/deny features when a period lapses.
- Add webhook idempotency (dedupe by event id) and verify signatures (already present).
- Gate product features by plan (the builder palette already reads plan `features`).

**Acceptance criteria**

- [x] Replaying the same webhook event is a no-op.
- [x] Cancelling in Stripe downgrades the user within one webhook cycle.
- [x] `currentPeriodEnd` is populated and drives access checks.

> Implemented in `src/app/api/webhooks/stripe/route.ts` with a PK'd
> `ProcessedWebhookEvent` claim (P2002 = duplicate → no-op, and the claim is
> released if a handler throws so Stripe retries). Handlers cover
> `checkout.session.completed`, `customer.subscription.updated` / `.deleted`,
> and `invoice.payment_failed`. `stripeCustomerId` / `stripeSubscriptionId` are
> stored on `UserSubscription`; `currentPeriodEnd` feeds
> `src/lib/billing.ts` → `isSubscriptionActive` / `getUserAllowedFeatures`,
> which drive the builder palette gating.

### 1.4 Asset uploads

- Image blocks currently only accept a URL (`via.placeholder.com`).
- Add upload → object storage (S3-compatible) with signed URLs + validation
  (type, size) and an `Asset` model.

**Acceptance criteria**

- [x] A user uploads an image in the builder and it renders without an external URL.
- [x] Oversized / wrong-type uploads are rejected client- and server-side.

> Implemented via `POST /api/uploads` (authz → rate limit → Zod metadata check →
> magic-byte sniff → store → `Asset` row) and the builder's "Upload image"
> control (`src/app/builder/BuilderClient.tsx`), which rejects bad type/size
> before hitting the network. Files land on local disk under
> `public/uploads` (served at `/uploads/<key>`; override with `UPLOAD_DIR`) —
> the `src/lib/storage.ts` boundary is where an S3-compatible driver would drop
> in for multi-instance deployments.

### 1.5 Data model hardening

- Add indexes: `Site.ownerId`, `Page.siteId`.
- Add `createdAt` / `updatedAt` to `Site` and `Page`.
- Add `SiteVersion` for publish snapshots + version history / undo.
- Add soft delete (`deletedAt`) where recovery matters.

**Acceptance criteria**

- [x] `prisma validate` passes and the migration adds the indexes.
- [x] Builder exposes at least "restore previous version".

> Migration `20261223000000_tier1_model_hardening` adds `Site.ownerId` /
> `Page.siteId` indexes, `createdAt` / `updatedAt`, `Site.slug` (unique),
> soft-delete (`deletedAt`), the `SiteVersion` history table, and unique
> Stripe-id indexes. The builder's History sidebar restores any snapshot into
> the draft via `restoreVersion` in `src/app/builder/actions.ts`.

### 1.6 Block & template library

A builder that offers three block types (text / button / image) cannot express a
real marketing site, and the seed shipped a single `Basic` plan with no usable
templates.

- Expand the block library and make it spec-driven: one table drives the palette,
  the inspector and the validator.
- Render every block through one surface-aware component so the editor, preview
  and published page can never drift.
- Seed real plans (Basic / Pro / Enterprise) and a template library assembled
  from the blocks, gated by plan.

**Acceptance criteria**

- [x] The palette ships ten block types; adding one is a data change, not a new renderer.
- [x] Premium blocks are hidden from the free palette and unlocked by a paid plan.
- [x] Seeded templates apply into a new site and render on both `/` and `/<slug>`.

> **Implemented.** `src/components/builder/types.ts` holds `BLOCK_SPECS` (10
> blocks: heading, text, button, image, list, divider, spacer, quote, video,
> hero) and the flat `nodePropsSchema`; `BlockView.tsx` renders all of them for
> the editor / preview / published surfaces and `Inspector.tsx` derives the edit
> controls from each spec. `FREE_FEATURES` (`src/lib/billing.ts`) now derives from
> `FREE_BLOCK_TYPES`. `prisma/seed.ts` seeds Basic / Pro / Enterprise plus six
> templates (Starter Landing, Personal Portfolio, Simple Blog Post, SaaS Product,
> Consultant Business, Conference Event).

---

### 1.7 Editor interactions

The canvas was add-only: blocks could be dropped in but not reordered, copied or
edited in place, and the preview offered no way to check a page at a smaller
size.

- Let blocks be reordered on the canvas and through per-block move controls.
- Allow duplicating and removing a block without leaving the canvas.
- Edit a block's primary text directly on the canvas, committing as plain text.
- Preview the page at desktop / tablet / mobile widths.

**Acceptance criteria**

- [x] Blocks reorder by drag or the up/down controls, and the order persists.
- [x] Duplicate inserts a fresh-id copy below the source and selects it.
- [x] Inline edits commit on Enter/blur, cancel on Escape, and never store HTML.
- [x] The preview overlay frames the page at each breakpoint width.

> **Implemented.** `BuilderCanvas.tsx` wraps the blocks in a `@dnd-kit`
> `SortableContext` with a drag handle plus an action toolbar (move up/down,
> duplicate, remove); `BuilderClient.tsx` reorders with `arrayMove` and clones
> with `cloneNode`. `EditableText.tsx` is a `'use client'` contentEditable span
> that writes back `textContent`, keeping `BlockView.tsx` server-safe for the
> published page, and an unchanged edit is a no-op. Covered by
> `canvas.test.tsx` (eight unit tests) and the inline-edit and preview-width
> flows in `e2e/builder.spec.ts`.

---

## Tier 2 — Engineering Rigor `P2`

### 2.1 Continuous integration

`.github/workflows/` is empty.

- Workflow on PR: `install → prisma validate → typecheck → lint → test → build`.
- Block merges on failure. Add a Postgres service container for integration tests.

**Acceptance criteria**

- [x] Every PR runs the full gate and fails loudly on error.
- [ ] `main` is protected by the check.

### 2.2 Real test suite

- **Unit:** validation schemas, authz helpers, plan-feature gating, password/reset logic.
- **Integration:** route handlers against a disposable DB (register, checkout, webhook idempotency).
- **E2E:** add `playwright.config.ts` + `e2e/` — signup → verify → build → publish.
- Enforce a coverage threshold on changed lines.

**Acceptance criteria**

- [x] `npm run test:e2e` actually runs (config + specs exist).
- [x] The critical path (register → verify → build → publish) is covered end-to-end in CI.

> **Implemented.** `e2e/critical-path.spec.ts` walks the whole flow in one test:
> it registers a fresh user through the signup form, reads the verification
> token straight from the database (SMTP is not configured under test), follows
> the `/verify-email` link, signs in, builds a block in `/builder`, publishes,
> and asserts the content renders on the public `/<slug>` page. A new `e2e` job
> in `ci.yml` provisions a `postgres:16` service container, applies migrations,
> seeds, installs Chromium, and runs the Playwright suite — so CI now exercises
> the full stack end-to-end rather than only typecheck/lint/unit/build. The same
> container also runs the route-handler integration suite (`npm run
test:integration`), which closes the "Postgres service container for
> integration tests" part of 2.1.

### 2.3 Formatting & hooks

- Add Prettier, `husky` + `lint-staged` (format + lint on commit), `commitlint` for conventional commits.

**Acceptance criteria**

- [x] Committing unformatted code fails or auto-formats.
- [x] Commit messages follow Conventional Commits.

> **Implemented.** Prettier owns formatting (`.prettierrc.json`: no semicolons,
> single quotes, 100-col) with `eslint-config-prettier` disabling the conflicting
> ESLint rules, so lint and format never fight. `npm run format` /
> `npm run format:check` do the work and `format:check` is a CI gate. `husky`
> installs two hooks from the `prepare` script: `pre-commit` runs `lint-staged`
> (Prettier + `eslint --fix` on staged files) and `commit-msg` runs `commitlint`
> with `@commitlint/config-conventional`. The whole repo was formatted once so
> the gate is green from day one.

### 2.4 Observability

- Structured logging (pino) with request IDs; error tracking (e.g. Sentry) with
  source maps; basic metrics (signup, publish, checkout success rate).

**Acceptance criteria**

- [x] A production error surfaces in the tracker with a request ID and stack.
- [x] Key business events are countable from logs/metrics.

> **Implemented — log-based (no pino, no Sentry).** The tracker is the log
> stream. `src/lib/logger.ts` emits one JSON line per event
> (`{ level, time, event, …meta }`) and flattens `Error` values to
> `name`/`message`/`stack`, so an error carries its stack. `src/proxy.ts`
> guarantees an `x-request-id` on every matched request (reusing an inbound value
> or minting one), forwards it onto the request and echoes it on the response;
> handlers read it with `requestIdFromHeaders` (`src/lib/request-id.ts`) and put
> it on their log lines — so a production error surfaces with both a request ID
> and a stack. Business events are countable through `recordMetric`
> (`src/lib/metrics.ts`), which emits a single `metric` line
> (`{ metric: signup|publish|checkout, outcome: success|failure }`) from the
> register route, the publish action and the Stripe checkout route. `pino` and
> `Sentry` were intentionally dropped: logging stays dependency-free and the log
> stream is the tracker.

---

## Tier 3 — Polish & Differentiation `P3`

### 3.1 Accessibility (WCAG 2.2 AA)

- Keyboard-operable builder (drag **and** keyboard/menu alternative), focus
  management, ARIA on the palette/canvas, contrast audit on the dark theme,
  `prefers-reduced-motion`.

**Acceptance criteria**

- [x] The full build→save flow is completable with keyboard only.
- [x] Automated a11y checks (axe) pass on core pages; no critical violations.

> **Implemented.** Each palette block now exposes a keyboard-operable **Add**
> button (the drag surface stays for pointer users); canvas blocks are
> `role="button"` with `aria-pressed` and Enter/Space activation; the remove
> control is revealed on focus; the preview overlay is a labelled `role="dialog"`
> closable with Escape; a `role="status"` live region announces canvas/save
> changes. `prefers-reduced-motion` disables decorative animation in
> `globals.css`; muted marketing text was darkened (`slate-500/600 → slate-400`)
> to clear the AA contrast threshold. Verified by `e2e/a11y.spec.ts`
> (`@axe-core/playwright`, no serious/critical violations on `/`, `/signin`,
> `/signup`) and the keyboard-only build→save flow in `e2e/builder.spec.ts`.

### 3.2 SEO & metadata

- Per-page metadata, canonical URLs, OG/Twitter images, `sitemap.ts`, `robots.ts`,
  JSON-LD for marketing pages.

**Acceptance criteria**

- [x] Marketing pages emit complete OG tags and validate in a social preview.
- [x] `sitemap.xml` and `robots.txt` are served correctly.

> **Implemented.** A dependency-free `src/lib/site.ts` holds the brand config and
> `siteUrl()`/`absoluteUrl()` helpers (base from `NEXT_PUBLIC_SITE_URL`, falling
> back to `AUTH_URL` then localhost). The root layout sets `metadataBase`,
> `openGraph`, `twitter` and `robots`; `src/app/opengraph-image.tsx` +
> `twitter-image.tsx` generate the 1200×630 card via `next/og`; the marketing
> home adds canonical + `SoftwareApplication` JSON-LD; `[slug]` sites get
> per-site canonical/OG; authenticated + auth-flow screens are `noindex`.
> `sitemap.ts` (dynamic, lists static routes + published sites) and `robots.ts`
> are served at `/sitemap.xml` and `/robots.txt`. Guarded by
> `src/lib/__tests__/site.test.ts`.

### 3.3 Performance

- Bundle budget, `next/image` everywhere, route-level code splitting, Lighthouse CI thresholds.

**Acceptance criteria**

- [x] Lighthouse CI enforces a performance/accessibility floor on key routes.

> **Implemented.** Two gates run in CI. (1) A **bundle budget** —
> `scripts/check-bundle-budget.mjs` (`npm run budget`) reconstructs each route's
> first-load JS from Next 16's `page_client-reference-manifest.js` (Next stopped
> emitting `app-build-manifest.json`), adds the shared `rootMainFiles` +
> `polyfillFiles`, gzips every chunk and fails the build when a route exceeds its
> ceiling (`/` & `/signin` 195 kB, `/signup` 200 kB, `/dashboard` & `/templates`
> 198 kB, `/builder` 285 kB). (2) **Lighthouse CI** (`lighthouserc.json`,
> `npm run lighthouse`) audits `/`, `/signin` and `/signup` on desktop via
> `lhci autorun` and hard-fails accessibility/best-practices/SEO below 0.95/0.90/
> 0.90, with performance two-tiered (`warn` 0.90, `error` 0.75) so the floor
> still guards regressions without flapping. Every image already goes through
> `next/image` (no raw `<img>` in `src/`). Both jobs live in
> `.github/workflows/ci.yml`; `.lighthouseci/` is git-ignored.

### 3.4 Theming & design system

- Extract tokens (color/space/type/radius) to a single source; add a light theme
  and a persisted theme toggle; document components.

**Acceptance criteria**

- [x] Theming is a token swap, not a per-component rewrite.
- [x] Every core screen renders correctly in both themes.

> **Implemented.** All colors/radii/shadows are CSS custom properties in
> `src/app/globals.css` (`:root` = dark, `.light` = override) referenced from
> `tailwind.config.ts` through `rgb(var(--token) / <alpha-value>)`; no raw
> Tailwind palette classes remain in `src/`, so a theme change is a pure variable
> swap. The gap was that nothing was wired up: `themeScript`
> (`src/components/theme/theme.ts`) is now inlined by the root layout (with
> `suppressHydrationWarning` on `<html>`) to apply the persisted choice before
> first paint, and `<ThemeToggle>` is mounted in `SiteHeader` and `AppHeader` —
> it flips `.light`, updates `theme-color` and persists to
> `localStorage['foundry-theme']`. Covered by `e2e/theme.spec.ts` (flip +
> persistence) and the light-theme pass of `e2e/a11y.spec.ts` (both themes on
> `/`, `/signin`, `/signup`). Components are documented in the README's
> "Design system" section.

### 3.5 UX completeness

- Toasts for success/error, comprehensive empty/loading/skeleton states,
  onboarding, undo/redo in the builder, autosave conflict handling.

**Acceptance criteria**

- [x] No action can fail silently in the UI.
- [x] Undo/redo works for at least the last N canvas operations.

> **Implemented.** The builder keeps a bounded (`MAX_HISTORY = 50`) undo/redo
> stack over the canvas: `Ctrl/Cmd+Z` and `Ctrl/Cmd+Shift+Z` (or the toolbar
> Undo/Redo buttons) restore a previous node list and re-persist it; in-field
> text undo is left to the browser. Autosave is now conflict-aware: `savePage`
> takes the `updatedAt` the client last saw and returns `conflict: true` instead
> of clobbering a draft that another tab/session changed, and the UI offers
> **Keep my version** / **Load the newer version** rather than failing silently.
> Save/publish/restore outcomes all surface in the toolbar status, notice strip
> or a `role="alert"` banner; the dashboard gained a first-run "Get started"
> checklist (create → publish → upgrade) and empty states exist for sites and
> templates. Route-level `loading.tsx` skeletons replace the global spinner on
> `/dashboard`, `/templates` and `/builder`. Covered by the undo/redo and
> two-session conflict cases in `e2e/builder.spec.ts`.

---

## Tier 4 — Scale & Operations `P4`

- **4.1 Async work:** move email + heavy jobs to a queue/worker; retries with backoff.
- **4.2 Data:** connection-pool tuning (Supabase pooler already in use), read
  replicas, query budgets, caching layer.
- **4.3 Ops:** health/readiness endpoints, containerization, IaC, backups + tested
  restore, structured audit log for sensitive actions.
- **4.4 Admin & RBAC:** an admin console for the now-existing `SUPERADMIN` role
  (there is **no UI today**), role management, support impersonation (audited).

**Acceptance criteria**

- [ ] A restore from backup has been performed successfully at least once in a non-prod environment.
- [x] `SUPERADMIN` can manage users/plans/templates through the UI.
- [x] Feature access is derived from role + plan in one place.

> **Implemented (P3).** `src/lib/jobs.ts` + `scripts/worker.ts` + `/api/jobs/process`
> provide a durable retrying job queue for email; `/api/health` and `/api/ready` are
> the liveness/readiness probes; `Dockerfile` (runner/migrate/worker targets) and
> `docker-compose.yml` containerize the stack; `scripts/db-backup.mjs` /
> `scripts/db-restore.mjs` wrap `pg_dump`/`pg_restore` with a confirmation guard;
> `AuditLog` + `src/lib/audit.ts` record sensitive actions; `/admin` gives
> ADMIN/SUPERADMIN access to users, plans, templates and the audit trail with
> audited, one-time, reversible support impersonation; `src/lib/capabilities.ts`
> is the single role + plan → capabilities resolver. The backup _restore drill_
> checkbox stays open until it is exercised against a non-production database.

---

## Recommended sequence

1. **Tier 0.1 → 0.6** — stop the bleeding. Closes the IDOR, enforces verification,
   adds validation + error handling. Highest risk-reduction per change.
2. **Tier 1.2 (migrations)** — do this _before_ any further schema work, so all
   later model changes are tracked.
3. **Tier 2.1 + 2.2 (CI + tests)** — lock in a safety net before Tier 1 features.
4. **Tier 1.1 (publishing)** + **1.3 (billing)** + **1.5 (model)** — close the
   product loop.
5. **Tier 1.4, Tier 3, Tier 4** — assets, polish, then scale.

### Definition of "done" for a tier

- Code merged with tests that fail if the behavior regresses.
- CI green; no new `any`, no new empty catch blocks.
- `README.md` / docs updated where setup or behavior changed.

### Guardrails to adopt now

- No `as any` in new code; type the `Json` payloads with Zod-inferred types.
- Every new route handler: authz check → schema parse → typed error handling.
- No secrets in the repo; `.env.example` stays in sync with boot validation.
