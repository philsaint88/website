# Stage 1 audit — template rebuild (Neighbourhood Table, Cove & Key Realty)

Branch: `feat/template-rebuild` (cut from `main` at `ee120ac`). No code changed in this stage.

## 1. How a template is defined, stored and rendered

### Storage

- `prisma/schema.prisma` → `Template { id, name @unique, category, data Json, plans SubscriptionPlan[] }`. No FK from `Site` to `Template`; applying a template copies page content into the site.
- `src/components/builder/types.ts` validates `Template.data` with `templateDataSchema`:
  - legacy: `BuilderNode[]` (single home page) → transformed to `{ pages: [{ path: '/', title: 'Home', nodes }] }`;
  - current: `{ pages: [{ path, title, nodes }] }`, 1–20 pages, canonical paths (`normalizePagePath`), `/` required, unique paths.
- Each page is a `nodeTreeSchema` (≤200 blocks). Blocks are `{ id, type, props }` where `type` is one of 25 types in `nodeTypeSchema` and `props` is one flat optional bag (`nodePropsSchema`), including current template-specific hooks: `variant` (`standard | property-listings | menu | bowl-builder`), `heroLayout` (`split | overlay | editorial | food`), `accentColor`, `entries[]` (`title, meta, body, image, points`), `items[]`, `imageAlts[]`, form labels.

### Seeding / authoring

- `prisma/seed.ts` (≈4,400 lines) is monolithic:
  - 10 templates inline (`TEMPLATES`) + 20 loaded from `prisma/seed-templates-extra.json` (includes **Neighbourhood Table** and **Cove & Key Realty**);
  - `expandTemplate()` expands each into 4–8 pages, generates blocks/copy and **special-cases** `category === 'Real Estate'` (Cove & Key), `category === 'Restaurant'` (Neighbourhood Table) and `brand === 'Cove & Key Realty' / 'Neighbourhood Table'`;
  - `plansForTemplate()` keeps only plans whose `features` cover every block type in the template;
  - `main()` upserts plans, the demo user (`test@example.com`, `SUPERADMIN`, Enterprise), **deletes all templates not in the seed set**, then upserts templates by name (`data`, `category`, `plans`).
- Admin editing: `/admin/templates` edits raw JSON in a textarea; actions validate with `parseTemplateData()` and audit the change.

### Applying

- `POST /api/templates/apply` (`src/app/api/templates/apply/route.ts`): auth → capability plan gating (template plan list + every node type ∈ allowed features) → `parseTemplateData` → transaction creating `Site` (name = template name) + `Page` rows (`path`, `data: nodes`) → redirect `/builder?site=`.
- **Page `title` is discarded** on apply; `Page` has no title column.

### Editing and publishing

- Builder (`src/app/builder/page.tsx`, `BuilderClient.tsx`, `actions.ts`): loads pages by path; `savePage` validates node tree + plan block gating, optimistic concurrency token; `createPage`/`deletePage`; publish `publishSite` snapshots every page into immutable `SiteVersion.snapshot` (`{ pages: [{ path, nodes }] }`, **titles not persisted**), flips `published`, slug, revalidates each page; unpublish/restore as implemented.
- Rendering:
  - `src/app/[slug]/page.tsx` (home) and `src/app/[slug]/[...path]/page.tsx` (sub-pages), ISR 60, read latest `SiteVersion.snapshot`, render `BlockView` (`surface="published"`, `siteSlug`), CSS vars via `siteThemeStyle`.
  - `src/app/domain-site/[[...path]]/page.tsx` for custom domains (dynamic). **It renders `BlockView` without `siteSlug`**, so the enquiry form on a custom domain posts an empty `siteSlug`.
  - `/templates/[id]` previews a template page with `surface="template-preview"` (links/forms disabled).
  - `BlockView` is one renderer for editor/published/preview: hero layouts (including `food`), features variants (`menu`, `property-listings` → `PropertyListingGrid`, `bowl-builder` → `BowlBuilder`), contact block → `PublicInquiryForm`, etc.
  - Fonts: `globals.css` self-hosts **Sora** and **Gloock** only (`public/fonts`); `siteThemeStyle` derives `--site-accent` from navbar `accentColor` and `--site-display-font` = Gloock if `heroLayout === 'editorial'`, else Sora. No per-template font pairing.
  - Enquiries: `PublicInquiryForm` → `POST /api/public-inquiries` (Zod, 20 KB cap, honeypot, in-memory per-site/IP/email rate limit) → `SiteInquiry` row. Owner sees them at `/sites/[id]/inquiries` (dashboard link + unread badge). **No email notification** is sent; no privacy-policy link; only name/email/subject/message fields.

## 2. What the builder cannot yet do that these two templates need

### Neighbourhood Table (Home, menu, item pages, bowl builder, locations, perks, order, contact; order or reserve; bowl builder with running total)

1. **Structured, editable content.** No menu/item/location/perk models or typed block data. Current approach: `features` entries with pipe/dot-delimited strings, and `BowlBuilder` with **hard-coded** bases/proteins/toppings/dressings/prices in the component. Editor cannot add menu categories/items, prices, dietary tags, item images (Inspector `entryFields` supports only `title|meta|body|points`, not `image`), locations or perks in a structured way.
2. **Item detail pages / dynamic routes.** Only static paths copied at apply. No `/menu/[item]` route, no data-driven page generation, no per-page titles/metadata.
3. **Order / reservation flow.** No cart, order records, pickup time, reservation (party size/date/time), confirmation page/receipt, owner notification, or status. Bowl builder only builds a pre-filled `/contact?subject=...&message=...` link.
4. **Payments.** No test-mode demo payment or provider-neutral interface; the only payments are Foundry's own Stripe plan subscriptions (`/api/stripe/*`).
5. **Fonts/brand system.** Doc requires Big Shoulders Display + Figtree; repo has only Sora/Gloock and no per-template font-token system. No license records for fonts.
6. **Sample data protection.** No marker for sample prices/reviews/figures, no publish warning until replaced.
7. **Complete states.** No template-level 404, no order/confirmation pages, no missing-image fallback, no structured form validation beyond fixed fields; only inline success/error on inquiry form.
8. **Owner email notification + privacy notice.** Missing (see above).

### Cove & Key Realty (Home, search, property pages, neighbourhoods, agents, buying, valuation, contact; filter homes; enquire; results beside a map updating together)

1. **Property data model.** `PropertyListingGrid` extracts type/location/price by splitting `entry.meta`/`entry.body` on `" · "` from three `features` entries; one image per entry and images not editable in the Inspector. No address, beds/baths/sqft, status, coordinates, gallery, features, agent relation or neighbourhood relation.
2. **Search page + map.** Only client-side filtering inside one block; no `/search` route, URL-synced filters, pagination, or map (no map library/provider). No results-beside-map layout or linked map/list selection.
3. **Detail pages.** No `/homes/[property]`, `/neighborhoods/[slug]`, `/people/[slug]`, `/buying` pages; page titles dropped on apply; no per-page SEO metadata.
4. **Agents & forms.** Team block is generic; no agent records/profile pages; one generic contact form (no phone, property address, buying/selling intent, timeline); no valuation-specific flow; no privacy notice link; owner notification by dashboard only.
5. **Fonts/brand system.** Doc requires Playfair Display + Mulish; repo has only Sora/Gloock; no per-site font tokens.
6. **Sample-data gate.** Same missing sample marker/publish warning; current seed has placeholder/old copy (“San Diego coast”, “coastal homes”).
7. **States.** No template 404, loading/empty/error for search/map, missing-image fallback; current empty filter message only.

### Shared engine gaps relevant to both

- **Editor**: no structured collections (menus, homes, agents, locations, perks); no collection item pages; page titles/SEO metadata not stored; only raw JSON template admin.
- **Forms**: fixed schema (name/email/subject/message), no per-form custom fields or privacy-notice link; spam protection is route-local in-memory map + honeypot (not the shared `rate-limit`/Upstash backend, no external spam service).
- **Owner notifications**: dashboard inbox only; no email job.
- **Publishing**: no sample-content warning; page titles not in snapshots; restore only home page.
- **Theme**: accent colour + 2 hardwired fonts; no per-template display/body font pair, palette tokens or section variants beyond hard-coded `heroLayout`/`variant` branches.
- **Images/licensing**: no per-template asset manifest or license records; `public/fonts` has no OFL/license files; remote Unsplash URLs and local SVGs used without a record.

## 3. Re-seeding: effect on existing sites

- A site copies template pages into `Page` rows at apply time; `publishSite` writes immutable `SiteVersion`. `seed.ts` never touches `Site`, `Page`, `SiteVersion` or `SiteInquiry`. **Re-seeding does not overwrite or break existing site drafts, published snapshots, custom domains or enquiries.**
- Risks of the current seed:
  1. `template.deleteMany({ where: { name: { notIn: currentNames } } })` deletes admin-created/custom templates.
  2. Template upserts overwrite any admin edits to seeded templates.
  3. Plan `features` are overwritten; if block types/plan gating change, existing sites using removed/disallowed blocks fail `savePage`/`publishSite` plan checks.
  4. Demo user is reset to `SUPERADMIN` + Enterprise on every seed run — dangerous outside local dev.
  5. Zod parsing on save/publish strips unknown props if the node schema changes; existing page JSON should stay backward compatible.
  6. No FK from `Site` to `Template`, so template deletion/rename is not DB-unsafe; only template library content is affected.

## 4. Doc vs code disagreements (flagged, not guessed)

1. **Previous attempt already in repo.** `main` `ee120ac` contains a partial rebuild of these two templates (`BowlBuilder.tsx`, `PropertyListingGrid.tsx`, `heroLayout: 'food'`, `features` variants, brand-specific seed branches using “Verde” copy, Sora/Gloock fonts, SiteInquiry inbox). The doc says start over and reuse no layout/style/copy/image; only names carry over. This must be archived/replaced, not extended.
2. **Fonts.** Doc specifies Big Shoulders Display + Figtree (Neighbourhood Table) and Playfair Display + Mulish (Cove & Key). Code ships only Sora + Gloock and selects display font from `heroLayout === 'editorial'`; no font-token system or license records.
3. **Template name.** Doc: “Gather & Grow Events”; code: “Gather & Grow” (all other 29 names match; “Cove & Key Realty” is already in `seed-templates-extra.json`). We only touch the two named templates; flagging the rename question.
4. **Template pages vs doc page map.** Current special-case builds only `/menu /build /locations /perks /contact` (Neighbourhood Table) and `/homes /neighborhoods /people /sell /contact` (Cove & Key); doc expects item pages, order/reserve, search, property pages, buying, agents, etc. Missing.
5. **Payments.** Doc requires test-mode, provider-neutral interface for orders/reservations; code has only Stripe plan subscriptions. No commerce/payment abstraction exists.
6. **Owner email notification.** Doc requires dashboard **and** email; code only writes `SiteInquiry` (no mail/job, no per-site notification address).
7. **Editable collections / sample warning / 404 states / licensing records.** Not present (see §2).
8. **Seed archive not done.** Doc build order step 1 “Archive the current template seeds and code”; `seed.ts` still special-cases these templates by brand/category.

## 5. Proposed plan (waiting for approval)

### Branch and archive (Stage 1/2)

- Work only on `feat/template-rebuild`; commit after each stage.
- Archive the current template generator/seed logic and the two templates’ old definitions as data/code (move to `prisma/archive/`, not executed), keeping existing 28 templates’ DB rows untouched. New seed registry (`prisma/templates/`) will contain only rebuilt templates and upsert **only those two names** (no `deleteMany`, no demo-user/role resets). Do not reset the database.
- Retire the two hard-coded components/variants (`BowlBuilder.tsx`, `PropertyListingGrid.tsx`, `heroLayout: 'food'`, brand/category seed branches) as we replace them with sound, data-driven primitives; reuse only generic infrastructure judged sound (pages/snapshots/versioning, inquiry inbox, Job/mail queue, rate limiter, auth).

### Stage 2 briefs

- Write `docs/briefs/neighbourhood-table.md` and `docs/briefs/cove-key-realty.md` with: audience, page map, main action, layout idea, type, colours, photo list (each licensed/source), signature moment; distinct from each other and all other templates. Wait for approval.

### Stage 3 engine additions (build with Neighbourhood Table first, then review before Cove & Key)

1. **Structured content blocks/collections** editable in the editor (menu categories/items with price/tags/image/ingredients; locations; perks; properties with address/price/beds/baths/sqft/type/status/gallery/features/neighbourhood/coordinates/agent; neighbourhoods; agents; FAQs) with Inspector editors (including entry images) and typed validation. Prefer page/template JSON for snapshot/versioning; add Prisma models only where needed.
2. **Dynamic detail routes and page titles/SEO**: store per-page titles/metadata in snapshots/pages (backward-compatible), add `/menu/[item]`, `/homes/[property]`, `/neighbourhoods/[slug]`, `/people/[slug]` (and buying/valuation pages) driven by published content.
3. **Search/filter/map**: URL-synced filter/search page for Cove & Key; results beside a linked map (choose MapLibre + OpenStreetMap or a labelled static map placeholder — no paid map key without approval). Menu filters (category/tag/dietary) for Neighbourhood Table.
4. **Ordering/reservation + payments** for Neighbourhood Table: data-driven bowl builder with running total, cart/order or reservation records, pickup/reservation details, confirmation state + receipt, owner dashboard + email; **payment provider interface** with a test-mode provider and explicit “demo — no money taken” UI (mobile money adapter later).
5. **Forms & notifications**: configurable form field schemas (contact, reservation, valuation/property enquiry with phone/address), privacy notice/link, shared rate limiter + honeypot (+ optional Turnstile only if you approve a provider), email notification to site owner via existing `Job`/`mail` queue; keep dashboard inbox.
6. **Foundation**: licensed self-hosted font pairs with recorded license files (Big Shoulders Display + Figtree, Playfair Display + Mulish), per-site theme tokens (`--font-display`, `--font-body`, palette); sample-content markers + publish warning; template-level 404, empty/error/confirmation states, missing-image fallbacks, long-title checks.
7. **Editor/admin**: allow editing collections, page titles/metadata and navigation from the builder without raw JSON; keep plan gating compatible with existing sites.

### Approval needed before execution

- **Database migrations**: expected for orders/reservations/submissions/notification settings if DB-backed; I will write the exact migration and ask before applying. No database reset.
- **Paid services / external providers**: map tiles (recommend MapLibre + OSM free), email (existing SMTP), spam (existing honeypot/rate limit; optional Turnstile only with your approval), payment test mode (built-in adapter, no live keys).
- **Images/fonts**: use self-hosted OFL Google fonts (record license files) and original/licensed imagery with recorded sources; placeholders labelled where unsure. Confirm if you want me to source/download licensed stock photos (e.g., Unsplash/Pexels) and record URLs/authors, or use labelled placeholders until client assets exist.
- **Archive/DB**: confirm archiving the old seed/special-case code and replacing the two DB template rows by name (existing sites remain untouched).

### Verification (before “done”)

Run the app; real browser at 360 px and 1440 px; screenshot every page; submit every form and confirm owner dashboard + email; WCAG 2.2 AA checks; main content < 2.5 s on 4G (Lighthouse throttled); report every gate item as pass / fail / not tested with evidence.
