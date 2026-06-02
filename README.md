# Monetizely Quoting Tool

A small Next.js app for setting up a SaaS pricing catalog and producing shareable customer quotes. Built for the Monetizely take-home exercise.

## Stack

- **Next.js 16 (App Router) + TypeScript** — server actions for all mutations, no separate API layer
- **Postgres (Neon) + Prisma 5** — Neon is Vercel-native and free-tier friendly
- **Tailwind CSS** for styling (no component library to keep dependencies lean)
- **Vitest** for unit tests (pricing engine)
- **Playwright** for the end-to-end test

## Running locally

```bash
# 1. Install deps
npm install

# 2. Set DATABASE_URL — get a free Neon connection string from https://neon.tech
cp .env.example .env
# edit .env and paste your DATABASE_URL

# 3. Create the schema and seed the Acme example catalog
npm run db:push      # creates the tables
npm run db:seed      # seeds the Analytics Suite example

# 4. Start the dev server
npm run dev
```

Open <http://localhost:3000> — you'll see the catalog. Click **Build a quote** on the seeded Analytics Suite to try the quote flow against the same data the take-home brief described.

### Tests

```bash
npm test              # 12 unit tests covering the pricing engine
npm run test:e2e      # Playwright: create catalog → quote → share URL → assert
```

The unit tests are network/DB-free. The E2E test needs `DATABASE_URL` set and an empty (or compatible) Postgres database — it builds the prod bundle and starts the server itself.

## Deploy to Vercel

1. Push this repo to GitHub.
2. In Vercel, **New Project → Import** the repo.
3. Add a Postgres database (Vercel's *Storage → Neon Postgres* integration sets `DATABASE_URL` automatically).
4. First deploy will run `prisma generate && next build` via the configured `build` script.
5. After the first deploy, open the Vercel CLI or a one-off task and run `npx prisma db push` against the production database (or wire it into a deploy hook). Run `npx tsx prisma/seed.ts` once if you want the Analytics Suite example seeded.

## What's in here

```
src/app/
  page.tsx                       Catalog landing (list of products)
  catalog/products/new/          Create a product (3 default tiers)
  catalog/products/[id]/         Edit a product: tiers + feature × tier matrix
  quotes/                        List of saved quotes
  quotes/new/                    7-step quote builder with a live preview pane
  q/[id]/                        Public, read-only, shareable quote view
src/lib/
  pricing.ts                     Pure pricing engine (computeQuote)
  pricing.test.ts                12 unit tests
  db.ts                          Prisma client singleton
prisma/
  schema.prisma                  Product / Tier / Feature / FeatureTierConfig / Quote / QuoteAddon
  seed.ts                        Seeds the Analytics Suite catalog
e2e/quote.spec.ts                One end-to-end happy path
```

## How the math works

The pricing engine lives in [`src/lib/pricing.ts`](src/lib/pricing.ts). It is **pure** — no DB, no React — so it can be exercised by unit tests and reused by both the live preview in the builder and the server-side recompute on save.

```
termMonths           MONTHLY 1  ANNUAL 12  TWO_YEAR 24
termDiscount         MONTHLY 0  ANNUAL 0.15  TWO_YEAR 0.25

base               = seats × basePricePerSeat × termMonths × (1 − termDiscount)
addon FIXED        = priceValue × termMonths
addon PER_SEAT     = addonSeats × priceValue × termMonths
addon PERCENT      = (priceValue / 100) × seats × basePricePerSeat × termMonths   (% of undiscounted base × months)

subtotal           = base + Σ addons
total              = subtotal × (1 − manualDiscount%)
```

The Acme sample from `sample-quote.xlsx` (Growth tier, 25 seats, Annual term, SSO + 5-seat API access) is encoded as a unit test and gives **$18,150** — matches the spreadsheet exactly.

Every line item carries a human-readable `formula` string, which is what shows up on the rendered quote.

## Decisions, assumptions, and open questions

These are the calls I made where the brief left room.

### Decisions

- **Term discount scope.** The brief says "Annual gets a 15% discount on the per-seat price." I read that strictly: term discount applies **only** to the base per-seat product line, not to add-ons. The Acme sample confirms this — the SSO fixed add-on is `$200 × 12 = $2,400`, not `× 0.85`. Documented in the engine and visible on the rendered quote.
- **Percent-of-product add-on basis.** I apply the percentage to the **undiscounted** base × months (i.e. `priceValue% × seats × basePricePerSeat × months`). It matches the spreadsheet's phrasing ("% of product cost") and stays legible on the quote. If the intent is "% of the discounted base," it's a one-line change in `pricing.ts`.
- **Manual discount applies last** to the subtotal of all line items. Stacks on top of the term discount.
- **PER_SEAT add-ons can use a different seat count than the product**, defaulting to the product's seats. The sample-quote uses 5 seats of API access on a 25-seat product — this is intentional per the brief and explicitly supported in the UI.
- **Quote snapshots.** When a quote is saved, I freeze the catalog + computed line items as JSON onto the `Quote` row. The shareable URL always shows the same numbers, even if the catalog is edited later. This matches the brief's "it's basically a read-only document at that point."
- **Server-side recompute on save.** The client preview is for UX; the saved totals are recomputed in the server action so the client can't tamper with values.
- **No login.** Both the catalog and the public quote view are open. The spec explicitly excludes auth.
- **Default valid-until is 30 days** after the quote date. Renders on the quote.

### Assumptions

- USD only, no tax, no proration. (Per the brief.)
- Add-ons selected on a quote must belong to the chosen tier and be marked `ADDON` — enforced server-side.
- Per-seat add-on seat count is at least 1 if selected.
- "Show me on the quote how each number was arrived at" → every line item includes the literal formula string, mirroring the column labels in `sample-quote.xlsx`.

### Questions I would have asked

1. Should the term discount also apply to per-seat add-ons? The sample says no, but a customer-friendly interpretation is yes. Easy to switch.
2. For percent-of-product add-ons under a multi-year term, should the % apply to the discounted base or the undiscounted base? I chose undiscounted because it matches the spreadsheet wording, but it's worth confirming.
3. Should add-ons be tier-inheritable (e.g. a percent-of-product add-on automatically scales with the tier price) or is per-(feature, tier) explicit pricing the right primitive? I went with explicit, matching the catalog's structure.
4. Is the analyst expected to see quotes from other analysts, or are these per-user lists? I built it single-tenant since auth was excluded.

### What I'd build next

- **Edit quotes** (the brief excluded this for time, but in real life it's the first ask).
- **Multi-currency** with FX snapshot at quote time.
- **PDF export** of the public quote view — straightforward with `@react-pdf/renderer` or Vercel's puppeteer.
- **Excel import** of a catalog, since clients clearly already work in Excel.
- **Versioned catalogs** so historical quote snapshots can be diffed against current pricing.
- **A real component library** (shadcn/ui) — kept it to plain Tailwind here to ship faster.
- **More E2E paths** — discount stacking, two-year term, percent-of-product add-on.
- **Auth + multi-tenant** once that's needed.
- **Optimistic UI** on the catalog editor save (currently does a full reload to pick up new IDs).
