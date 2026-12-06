# gh1m.gabochie.com — MVP build plan

**Decision (locked):** one **conversion-first public site** + an **auth-ready member portal** on the same codebase. **Paylead remains the billing system of record.** Start on **Paylead Pro (GH₵149)** with **semi-auto access**, upgrade to **Business (GH₵399)** later for webhooks → true auto access.

> Goal: ship a credible, working site this week that **sells via Paylead today** and **holds paid members** — without rebuilding payments or duplicating Paylead.

---

## 1. What this is / isn't
- **Is:** marketing/funnel, lead capture, member hub (products, course, schedule, affiliate resources), staff admin.
- **Isn't:** a payment processor, subscription engine, or affiliate commission tracker. **Paylead does money + affiliates.**

## 2. Stack (your GitHub + Cloudflare)
- **Astro** + `@astrojs/cloudflare` (SSR) deployed on **Cloudflare Pages**.
- **Pages Functions / Worker runtime** for server endpoints. Use **`npx wrangler`**.
- **D1** (SQLite) — users, sessions, tokens, grants, content metadata.
- **R2** — PDFs, swipe files, contracts (private; signed/download via Worker auth check).
- **Cloudflare Access (Zero Trust)** — protects `/admin` (staff SSO). *Not* for members.
- **Email magic link** — tokens hashed in D1; send via **Resend** free tier (or Postmark). 
- **Video** — unlisted YouTube embeds (free) or **Cloudflare Stream** (private, paid).
- **Domain** — `gh1m.gabochie.com` → Pages custom domain (DNS already on Cloudflare).
- **Node 22 + npm 10** are available; `npx wrangler` for Cloudflare CLI.

## 3. Roles & permissions
| Role | Can |
|---|---|
| **super_admin** | Everything: manage roles, settings, billing links, audit, delete. |
| **staff_admin** | Manage **content, schedule, resources, products, grants**; view members; approve access. **Cannot** change roles or delete owner. |
| **member** | View **granted** products, course, schedule, resources, affiliate resources, own account. |
| **affiliate** (flag) | Member + affiliate resources + link to **Paylead** affiliate program. (No custom commission tracking in v1.) |

## 4. Access flow — Paylead Pro, semi-auto (no webhooks)
Paylead API/webhooks are a **Business** feature, so v1 uses a claim + approval flow:

1. Buyer pays on the relevant **Paylead** product.
2. Paylead **after-purchase redirect** → `https://gh1m.gabochie.com/activate` (set per product).
3. Buyer enters the **same email** used at Paylead → **magic link** verifies email → account created `status=pending`.
4. **Admin** opens `/admin/grants`, verifies the purchase in the Paylead dashboard, clicks **Approve** → `status=active` + entitlements granted.
5. Buyer logs in → sees their content.

**Fallbacks:** optional per-order **access code** (redeem at `/activate`); admin can add members/grants manually.
**Upgrade path (Phase 3):** Business webhooks → `/api/paylead/webhook` (verify signature) → auto-create user + grant + welcome email.

## 5. Entitlements model
`access_grants(user_id, product_key)` maps a member to what they bought. Content checks the grant. Product keys: `guide`, `toolkit`, `vault`, `method`, `inner_circle`. Staff/admin get a **preview** toggle.

## 6. Routes
**Public:** `/` · `/products` · `/products/[key]` · `/about` · `/faq` · `/affiliate` · `/contact` · `/login` · `/activate` · `/logout`
**Member (`/app`):** `/app` (dashboard) · `/app/products` · `/app/course` · `/app/course/[module]` · `/app/schedule` · `/app/resources` · `/app/affiliate` · `/app/account`
**Admin (`/admin`, Cloudflare Access):** `/admin` · `/admin/members` · `/admin/grants` · `/admin/products` · `/admin/content` · `/admin/schedule` · `/admin/resources` · `/admin/settings` · `/admin/audit`
**API:** `POST /api/auth/request` · `GET /api/auth/verify` · `POST /api/auth/logout` · `GET /api/download/[key]` · `POST /api/paylead/webhook` (Phase 3)

## 7. Data model
See [`db/migrations/`](db/migrations/). Tables: `users`, `sessions`, `login_tokens`, `products`, `access_grants`, `modules`, `lessons`, `schedule`, `resources`, `settings`, `audit_log`.

## 8. Security
- **Magic tokens:** 32-byte random, **SHA-256 hash stored**, single-use, 15-min expiry; rate-limit by IP + email.
- **Sessions:** HttpOnly, Secure, SameSite=Lax cookie; 30-day; revocable.
- **`/admin`:** Cloudflare Access policy (email/GitHub SSO) **plus** app-level role check.
- **Downloads:** short-lived URLs or Worker auth check; **R2 bucket never public**.
- **CSRF:** SameSite cookies + POST mutations; no state-changing GETs.
- **Secrets:** Pages env vars / `wrangler secret`; never in client bundle.
- **Audit log:** all role/access/grant changes.
- **Privacy:** account deletion request path; store minimal PII.

## 9. Phased plan
### Phase 1 — this week (MVP)
- [ ] Astro + Cloudflare adapter, D1 + R2 bindings, deploy to Pages, custom domain `gh1m.gabochie.com`.
- [ ] Public: home (funnel to Paylead), products, about/faq, affiliate, contact, lead capture.
- [ ] Auth: magic link request/verify, sessions, `/logout`.
- [ ] `/activate` claim flow → pending member → admin approve.
- [ ] Member dashboard shell: products (gated), course, schedule, resources, affiliate, account.
- [ ] Admin: members, grants (approve), content upload to R2, schedule/resources, products.
- [ ] Cloudflare Access on `/admin`.
### Phase 2 — week 2–3
- [ ] Load all content (Vault products, course modules, schedule, affiliate swipe).
- [ ] Email automations (welcome, drip, re-engage), analytics, A/B later.
- [ ] Polish, accessibility, mobile QA.
### Phase 3 — month 2
- [ ] Paylead **Business** webhook → auto access.
- [ ] Affiliate data integration (if desired).
- [ ] `inner_circle` subscription gating (Paylead subscriptions).
- [ ] Optional custom domain email, backups.

## 10. Budget (GH₵100–300/mo)
- Paylead **Pro GH₵149/mo**.
- Cloudflare **Pages/Workers/D1/R2/Access**: free/low tiers for this scale.
- Resend email: **free tier**.
- Total ≈ **within budget**; upgrade to Paylead Business only when auto-access pays for itself.

## 11. Out of scope for v1
Custom payments/subscriptions, custom affiliate commission tracking, native mobile app, non-GH₵ currencies, complex LMS (quizzes/progress certificates) — add later.

## 12. Success metrics
- Paylead click-throughs from site → purchases.
- Activate → approved member conversion.
- Member logins / content completion (if tracked).
- Time-to-access (should be < 24h semi-auto).

---
**Related:** product + Paylead docs at [`../PRODUCTS/01-GH1M-AI-DIGITAL-PRODUCT-CHEAT-CODE/`](../PRODUCTS/01-GH1M-AI-DIGITAL-PRODUCT-CHEAT-CODE/) · deploy steps in [`DEPLOY.md`](DEPLOY.md) · env in [`.env.example`](.env.example).
