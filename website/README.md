# gh1m.gabochie.com — website

Conversion-first public site + member portal for **G. Abochie**, selling digital
products with **Paylead + Paddle + manual payment**.

Live: <https://gh1m.gabochie.com>

## Stack

- **Astro 7** (`output: 'server'`) on **Cloudflare Workers**
- **D1** (SQLite) for users, access, products, blog, leads, claims
- **R2** (`FILES`) for gated files
- **Brevo or Resend** for transactional email
- **Turnstile** (optional) for bot protection
- Magic-link auth (no passwords)

## What it does

**Public funnel**
- Home, products, product detail, services, blog, FAQ, affiliate, legal pages
- Each product can expose up to three buy paths:
  1. **Paylead** (primary; MoMo/card)
  2. **Paddle** (fallback; show automatically when `products.paddle_url` is set)
  3. **Manual** (bank transfer / Mobile Money + a structured claim form)
- Lead capture (hero + exit intent) writes to D1 and sends a welcome email.
- Blog posts live in the D1 `posts` table and render at `/blog/[slug]`.

**Post-purchase**
1. Buyer pays on Paylead, Paddle, or manually.
2. Buyer opens `/activate`, enters the checkout email, product, **how they paid**,
   and an optional order reference.
3. A **pending grant** is created with the correct `source`
   (`paylead` / `paddle` / `manual`) and a magic link is emailed.
4. Admin verifies the payment and approves (or approves a manual claim).
5. Delivery email is sent, access becomes active, buyer lands in `/app`.

**Manual claims**
- `/products/[key]#manual` contains a claim form (email, reference, amount, note).
- A claim creates a pending grant + a `manual_claims` row, emails the buyer and
  the owner, and appears in the admin queue.
- Admin can approve (unlocks access + sends delivery email) or reject.

**Admin** (`/admin`, staff roles only)
- Pending access requests with **source** and **order reference**
- Pending manual claims queue
- Member list and suspend action
- Maintenance button (cleans expired sessions/tokens/rate limits)
- **Growth** page: funnel events, lead segments, nurture controls, webhook log,
  Paddle price mapping and CSV exports
- **Audit** page: searchable/filterable audit log with CSV export
- Read-only content overview

**Growth & automation**
- Day-2 and day-7 lead nurture emails with signed one-click unsubscribe
- Paddle Billing webhook (`transaction.completed`, `subscription.activated`)
  auto-grants access and sends delivery email
- Optional Paylead/generic signed webhook (HMAC) with the same grant path
- First-party funnel events stored in D1 (no cookies, no third-party pixels)
- `npm run backup` exports D1 and lists R2; optional daily GitHub Action runs
  cleanup + nurture

## Routes

| Route | Purpose |
|---|---|
| `/` | Home + lead capture |
| `/products`, `/products/[key]` | Offer + checkout + manual claim |
| `/services` | B2B services |
| `/blog`, `/blog/[slug]` | Content |
| `/activate` | Post-purchase activation (provider-aware) |
| `/login` | Magic-link login |
| `/app/*` | Member portal (active members only) |
| `/admin/*` | Staff dashboard |
| `/api/activate` | Create pending grant + send magic link |
| `/api/leads` | Idempotent lead capture |
| `/api/manual-claim` | Manual payment claim |
| `/api/admin/approve` | Approve/grant/suspend + claim approve/reject |
| `/api/admin/maintenance` | Cleanup expired rows |
| `/api/admin/export` | CSV export (leads or audit) |
| `/api/cron/nurture` | Send due nurture emails (token or staff) |
| `/api/webhooks/paddle` | Paddle Billing webhook |
| `/api/webhooks/paylead` | Optional signed Paylead/generic webhook |
| `/api/unsubscribe` | Signed one-click unsubscribe |
| `/api/auth/*` | Request/verify/logout |

## Local development

Requirements: Node `>=22 <23`, npm 10.

```bash
cd website
npm install
cp .env.example .dev.vars      # fill local values
npm run db:local               # migrate + seed local D1
npm run dev
```

Useful scripts:

```bash
npm run check                  # astro check (types/templates)
npm run test                   # vitest unit tests
npm run test:e2e               # playwright smoke tests
npm run build                  # production build
npm run db:migrate:remote      # apply D1 migrations to production
npm run db:seed:remote         # seed production (safe to re-run)
npm run backup                 # D1 export + R2 listing (Windows PowerShell)
npm run deploy                 # build is required first: wrangler deploy
```

## Environment

See `.env.example`. Key variables:

| Variable | Required | Notes |
|---|---|---|
| `SESSION_SECRET` | yes | Long random string |
| `EMAIL_FROM` | yes | Verified sender |
| `RESEND_API_KEY` / `BREVO_API_KEY` | one | Transactional email |
| `EMAIL_PROVIDER` | no | `resend` or `brevo` |
| `OWNER_EMAILS` | yes | Comma-separated super admins |
| `SUPPORT_WHATSAPP` | yes | Used for WhatsApp links |
| `PUBLIC_TURNSTILE_SITE_KEY` | optional | Widget renders only with both keys |
| `TURNSTILE_SECRET_KEY` | optional | Server-side verification |
| `MAINTENANCE_TOKEN` | optional | External cron cleanup + nurture token |
| `PADDLE_WEBHOOK_SECRET` | optional | Paddle webhook signature secret |
| `PADDLE_API_KEY` | optional | Paddle API key for buyer-email lookup |
| `PAYLEAD_WEBHOOK_SECRET` | optional | HMAC secret for generic Paylead webhook |
| `SOCIAL_*` | optional | Links hidden until set |

Commerce data lives in **D1**, not env:

- `products.paddle_url` — Paddle checkout URL per product
- `products.paddle_price_id` — Paddle `pri_…` id for automatic webhook grants
- `settings.manual_payment_info` — bank/MoMo instructions

## Database

Migrations are in `db/migrations/` and are applied in order:

- `0001_init.sql` — users, auth, products, grants, content, audit
- `0002_leads.sql` — lead capture
- `0003_posts.sql` — blog posts
- `0004_commerce.sql` — `products.paddle_url`
- `0005_fixes.sql` — Paddle grant source, manual claims, rate limits
- `0006_growth.sql` — nurture fields, Paddle price ids, webhook events, events

```bash
npm run db:migrate:local
npm run db:migrate:remote
```

`db/seed.sql` is idempotent and safe to re-run. It intentionally contains
placeholders for Paddle URLs and manual payment details.

## Deploy

```bash
npm run check
npm run test
npm run build
npm run db:migrate:remote
npm run deploy
```

CI lives in `.github/workflows/` (typecheck, tests, build, deploy, CodeQL).
Production deploy is gated by the repository variable `DEPLOY_ENABLED=true`.

## Security notes

- Magic-link tokens: random, SHA-256 hashed at rest, 15-minute TTL, single use.
- Session cookie: `HttpOnly`, `Secure` in production, `SameSite=Lax`, 30 days.
- Middleware gates `/app` (active member) and `/admin` (staff role).
- Security headers + Astro hash-based CSP; Turnstile origins are allowed.
- State-changing POSTs enforce a same-origin check.
- Login / activate / leads / claims are rate-limited in D1.
- Paddle webhooks require a valid `Paddle-Signature` (5-minute replay window);
  Paylead/generic webhooks require an HMAC of the raw body.
- Webhook event ids are stored so provider retries cannot double-grant.
- Unsubscribe links are HMAC-signed; marketing email is never sent without one
  when `SESSION_SECRET` is missing.
- All D1 queries are parameterized.
- Approved/suspended actions are written to `audit_log`.

## Manual setup still required

These cannot be completed from code alone:

1. **Paddle**: create checkout links and set `products.paddle_url`; add the
   `pri_…` price id to `products.paddle_price_id` to enable webhook auto-grants.
2. **Manual payment**: replace `[MANUAL_PAYMENT_INFO]` in `settings.manual_payment_info`.
3. **Turnstile**: create a widget and set both keys; redeploy.
4. **Social links**: set `SOCIAL_*` variables (or leave them hidden).
5. **Cloudflare Access** (recommended): protect `/admin` at the edge in addition to
   the app role check.
6. **Monitoring**: Workers Logs are enabled (`observability`); connect alerts or
   Sentry for error tracking.
7. **Scheduler** (recommended): set `MAINTENANCE_TOKEN` as a Worker secret and a
   GitHub repository secret. The `maintenance` workflow then runs cleanup +
   nurture daily. Without it, use the admin buttons.
8. **Webhooks**: set `PADDLE_WEBHOOK_SECRET` and add
   `https://gh1m.gabochie.com/api/webhooks/paddle` in Paddle. Optionally set
   `PADDLE_API_KEY` so buyer email can be looked up from `customer_id`.
   For Paylead, only enable `PAYLEAD_WEBHOOK_SECRET` if your plan can POST the
   documented signed JSON contract.
9. **Backups**: run `npm run backup` monthly and store the export off Cloudflare;
   do one restore drill into a scratch D1 database.

## Known limits

- Paddle webhooks make approval automatic; Paylead stays manual unless the
  signed generic webhook is available on your plan. The admin queue remains the
  safe fallback.
- Portfolio/blog content should be reviewed for accuracy and helpfulness before
  publishing (Google helpful-content / E-E-A-T).
- Backups are scripted but not scheduled by Cloudflare. Add `npm run backup` to
  your own routine or a private CI job.
