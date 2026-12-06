# Deploy — gh1m.gabochie.com (Phase 1)

Step-by-step from zero to a live site. Run from `/public/gh1m/website`.
You have GitHub + Cloudflare; DNS for `gabochie.com` is already on Cloudflare.

---

## 0. Prerequisites
- Node 20+ (you have 22), npm 10+, a Cloudflare account, a GitHub repo.
- Cloudflare CLI via `npx wrangler` (no global install needed).
- Paylead Pro store live with products/links and an **after-purchase redirect** to `https://gh1m.gabochie.com/activate`.

## 1. Log in to Cloudflare
```bash
npx wrangler login
```

## 2. Create D1 + R2
```bash
npx wrangler d1 create gh1m
npx wrangler r2 bucket create gh1m-files
```
Copy the `database_id` printed by D1 into `wrangler.jsonc` (step 4).

Apply migrations + seed (remote):
```bash
npm run db:migrate:remote
npm run db:seed:remote
```
> For local dev use `npm run db:local` (migrations + seed against local D1).

## 3. Install dependencies
```bash
npm ci
npm run check   # typecheck
npm run build   # production build sanity check
```
The Astro app is already scaffolded; do **not** re-run `npm create astro`.

## 4. Wire bindings (`wrangler.jsonc`)
```jsonc
{
  "name": "gh1m",
  "compatibility_date": "2026-12-01",
  "compatibility_flags": ["nodejs_compat"],
  "routes": [
    { "pattern": "gh1m.gabochie.com", "custom_domain": true }
  ],
  "d1_databases": [
    {
      "binding": "DB",
      "database_name": "gh1m",
      "database_id": "PASTE_FROM_STEP_2",
      "migrations_dir": "db/migrations"
    }
  ],
  "r2_buckets": [
    { "binding": "FILES", "bucket_name": "gh1m-files" }
  ]
}
```
Server routes read bindings via `locals.runtime.env.DB` / `env.FILES` (see `src/lib/db.ts`).

## 5. Local development
```bash
cp .env.example .dev.vars        # fill real values
npm run dev                      # Astro dev server
```
Smoke-test: `/`, `/login`, `/activate`, `/app`, `/admin`.

## 6. Push to GitHub + deploy the Worker
```bash
git init && git add . && git commit -m "Phase 1: gh1m site"
git remote add origin <YOUR_GITHUB_REPO_URL>
git push -u origin main
```
`@astrojs/cloudflare` v13+ deploys to **Cloudflare Workers**, not Pages. Deploys run through `deploy.yml` once the secrets and `DEPLOY_ENABLED` variable are set (step 13).

> Manual deploy: `cd website && npm run build && npm run deploy`
> (`npm run deploy` runs `wrangler deploy --config dist/server/wrangler.json`.)

## 7. Custom domain
The `routes` entry in `wrangler.jsonc` attaches `gh1m.gabochie.com` on the first deploy. You can also add it in the dashboard under **Workers & Pages → gh1m → Settings → Domains & Routes**. Wait for **Active**.

## 8. Secrets (Production)
```bash
npx wrangler secret put SESSION_SECRET
npx wrangler secret put RESEND_API_KEY
npx wrangler secret put EMAIL_FROM
npx wrangler secret put OWNER_EMAILS
```
Also add the public `PAYLEAD_*` vars and `SUPPORT_WHATSAPP` under **Workers & Pages → gh1m → Settings → Variables** (or as `vars` in `wrangler.jsonc`).

## 9. Email (Resend)
- Create a Resend account, verify `gabochie.com` (or start with their test domain).
- Put the API key in `RESEND_API_KEY`; set `EMAIL_FROM`.
- Magic-link emails: subject “Your login link”, one clear button, 15-minute expiry notice.

## 10. Protect `/admin` with Cloudflare Access
Zero Trust → **Access → Applications → Add → Self-hosted**:
- Application domain: `gh1m.gabochie.com`, path `admin`.
- Policy: **Allow** → emails = your owner/staff emails (or GitHub SSO).
- Session duration: e.g. 8h.
App-level role check **must still run** (defense in depth).

## 11. Create your super admin
Insert your email in D1 (replace values):
```sql
INSERT OR REPLACE INTO users (id,email,name,role,status)
VALUES ('usr_owner','you@example.com','G. Abochie','super_admin','active');
```
Or sign in via `/login` as pending, then approve yourself in D1 for the first admin.

## 13. CI/CD (GitHub Actions)
Workflows live at the repo root: `../.github/workflows/`.

**One-time setup**
Create a Cloudflare API token (My Profile → API Tokens → Create Token) with:
- **Account → Workers Scripts → Edit**
- **Account → D1 → Edit**
- **Account → Workers R2 Storage → Edit**

Then in GitHub → repo → **Settings → Secrets and variables → Actions**:
- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`

Create a **production** environment (Settings → Environments) if you want manual approval before deploys.

Then enable CD: add a repository **variable** `DEPLOY_ENABLED=true` (Settings → Secrets and variables → Actions → Variables). Deploys are skipped until this is set, so `main` stays green while you configure Cloudflare.

**What runs**
- `ci.yml` (push/PR): `npm ci` → `astro check` → Vitest + coverage gate → `astro build` → dependency audit.
- `deploy.yml` (push to `main` / manual): migrations → Worker deploy → Playwright smoke against production.
- `codeql.yml`: static analysis for JS/TS.
- `dependabot.yml`: weekly npm + Actions updates.

Run the same checks locally:
```bash
npm run check && npm run test:coverage && npm run build
E2E_BASE_URL=https://gh1m.gabochie.com npm run test:e2e
```

## 14. Go-live checklist
- [ ] `gh1m.gabochie.com` resolves + HTTPS.
- [ ] Home CTA opens the correct **Paylead** product link in a new tab.
- [ ] Magic-link login works (check spam).
- [ ] `/activate` creates a `pending` user; `/admin/grants` can approve → member sees content.
- [ ] R2 download requires auth (test logged-out 401/redirect).
- [ ] `/admin` blocked by Access when logged out of Cloudflare.
- [ ] Mobile pass on a real phone (MoMo buyers are mobile-first).
- [ ] Set Paylead after-purchase redirect → `/activate` on each product.
- [ ] Backups: export D1 (`wrangler d1 export`), keep R2 copy.
- [ ] CI green; `deploy.yml` completes and production smoke test passes.

## 15. Later (Phase 3)
- Upgrade Paylead to **Business**, add `POST /api/paylead/webhook` with signature verification → auto create user + grant.
- Add `inner_circle` subscription gating.
- Add analytics (Cloudflare Web Analytics is free, privacy-friendly).
