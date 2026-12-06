# gh1m.gabochie.com — website MVP

Conversion-first public site + auth-ready member portal for **G. Abochie**, selling on **Paylead**.
Phase 1 app is scaffolded: public funnel, magic-link auth, activate/approve flow, member portal, and staff admin.

## Status
- [x] Architecture + access flow + phases → [`PLAN.md`](PLAN.md)
- [x] D1 migrations → [`db/migrations/`](db/migrations/)
- [x] Seed data (products, course shell, resources, settings) → [`db/seed.sql`](db/seed.sql)
- [x] Deploy runbook → [`DEPLOY.md`](DEPLOY.md)
- [x] Env template → [`.env.example`](.env.example)
- [x] Astro app scaffold + public pages + auth + member portal + admin
- [x] Security headers + CSP (Astro hash-based + header hardening)
- [x] Unit/integration tests (Vitest) · E2E smoke (Playwright) · coverage gates
- [x] CI (typecheck + tests + build) and CD (Pages deploy + migrations + smoke)
- [ ] Fill real Paylead links, R2 content, and deploy (see `DEPLOY.md`)

## Stack
Astro + `@astrojs/cloudflare` on **Cloudflare Pages** · **D1** · **R2** · **Cloudflare Access** (`/admin`) · email magic-link (Resend).

## What it does
- Public funnel that sends buyers to **Paylead** product links (Paylead = billing).
- Buyers land on `/activate`, verify email, become a **pending** member; admin approves in `/admin/grants`.
- Members see only what they bought (`access_grants`), plus course, schedule, resources, affiliate links.
- Staff manage content/members behind Cloudflare Access.

## Quick start
```bash
# from /public/gh1m/website
npm ci                             # Node 22 (see .nvmrc)
cp .env.example .dev.vars          # fill values
npm run dev                        # local site on Astro dev server

npm run check                      # typecheck (astro check)
npm run build                      # production build

# Cloudflare resources (one-time)
npx wrangler login
npx wrangler d1 create gh1m
npx wrangler r2 bucket create gh1m-files
npm run db:migrate:remote          # apply db/migrations
npm run db:seed:remote             # idempotent seed
```
Local DB: `npm run db:local` (migrate + seed against D1 local).
Full steps (custom domain, secrets, Access, go-live checklist) → [`DEPLOY.md`](DEPLOY.md).

## Testing
```bash
npm run test            # Vitest unit/integration (auth tokens, sessions, middleware)
npm run test:coverage   # same + V8 coverage; fails below 85% on tested modules
npm run test:e2e        # Playwright smoke; set E2E_BASE_URL to target a deployment
npm run check           # Astro typecheck
```
Coverage is scoped to the security-critical surface (`src/lib/auth.ts`, `src/middleware.ts`) and enforced with thresholds. E2E covers the public pages, security headers, and access control on `/app` + `/admin`.

## CI/CD
- [`../.github/workflows/ci.yml`](../.github/workflows/ci.yml) — on push/PR: `npm ci` → typecheck → tests + coverage → build → dependency audit.
- [`../.github/workflows/deploy.yml`](../.github/workflows/deploy.yml) — on `main`: apply D1 migrations → deploy Cloudflare Pages → Playwright smoke against production.
- [`../.github/workflows/codeql.yml`](../.github/workflows/codeql.yml) — CodeQL (JS/TS) on push/PR + weekly.
- [`../.github/dependabot.yml`](../.github/dependabot.yml) — weekly npm + GitHub Actions updates.

Required repo secrets for deploy: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID` (see `DEPLOY.md` § CI/CD). CD is gated by the repository variable `DEPLOY_ENABLED=true`.

## Roles
`super_admin` · `staff_admin` · `member` · affiliate flag. See [`PLAN.md`](PLAN.md#3-roles--permissions).

## Budget
Paylead **Pro GH₵149/mo** + Cloudflare free/low tiers + Resend free tier ≈ within GH₵100–300/mo.
Upgrade to Paylead **Business** only for webhooks/auto-access (Phase 3).

## Related
- Business strategy + Paylead: [`../PRODUCTS/01-GH1M-AI-DIGITAL-PRODUCT-CHEAT-CODE/platform/PAYLEAD-SETUP.md`](../PRODUCTS/01-GH1M-AI-DIGITAL-PRODUCT-CHEAT-CODE/platform/PAYLEAD-SETUP.md)
- Upsell ladder: [`../PRODUCTS/01-GH1M-AI-DIGITAL-PRODUCT-CHEAT-CODE/upsells/UPSELL-MAP.md`](../PRODUCTS/01-GH1M-AI-DIGITAL-PRODUCT-CHEAT-CODE/upsells/UPSELL-MAP.md)
