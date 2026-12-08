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
- Read-only content overview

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
| `MAINTENANCE_TOKEN` | optional | External cron cleanup token |
| `SOCIAL_*` | optional | Links hidden until set |

Commerce data lives in **D1**, not env:

- `products.paddle_url` — Paddle checkout URL per product
- `settings.manual_payment_info` — bank/MoMo instructions

## Database

Migrations are in `db/migrations/` and are applied in order:

- `0001_init.sql` — users, auth, products, grants, content, audit
- `0002_leads.sql` — lead capture
- `0003_posts.sql` — blog posts
- `0004_commerce.sql` — `products.paddle_url`
- `0005_fixes.sql` — Paddle grant source, manual claims, rate limits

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
- All D1 queries are parameterized.
- Approved/suspended actions are written to `audit_log`.

## Manual setup still required

These cannot be completed from code alone:

1. **Paddle**: create checkout links and set `products.paddle_url` for each product.
2. **Manual payment**: replace `[MANUAL_PAYMENT_INFO]` in `settings.manual_payment_info`.
3. **Turnstile**: create a widget and set both keys; redeploy.
4. **Social links**: set `SOCIAL_*` variables (or leave them hidden).
5. **Cloudflare Access** (recommended): protect `/admin` at the edge in addition to
   the app role check.
6. **Monitoring**: Workers Logs are enabled (`observability`); connect alerts or
   Sentry for error tracking.
7. **Cron cleanup** (optional): call `POST /api/admin/maintenance` with
   `x-maintenance-token` from an external scheduler, or run it from the admin UI.

## Known limits

- Approval is manual until Paylead/Paddle webhooks are enabled.
- Portfolio/blog content should be reviewed for accuracy and helpfulness before
  publishing (Google helpful-content / E-E-A-T).
- No automated backup/export routine; D1/R2 durability relies on Cloudflare.
