# PAYLEAD SETUP — sell the entire product suite on Paylead

**Platform decision: Paylead only** (`paylead.app`). Verified from Paylead's own site (Dec 2026) that it supports every rung of the ladder natively: **order bumps, one-click upsells, bundles, payment links, subscriptions, affiliates, instant digital delivery, and MoMo + card.** So there is **no need for Selar** — replace every "Selar" reference in operational copy with **Paylead**.

> **Fees (verify current at `paylead.app/pricing`):**
> - **Starter — free:** **4% + GH₵1** per sale. Store + checkout + 1 funnel + 150 contacts.
> - **Pro — GH₵149/mo:** **2%** per sale, unlimited funnels/AI pages, unlimited contacts, 2 stores, 14-day trial.
> - **Business — GH₵399/mo:** **1%** per sale, 5 stores, API/webhooks.
> - **Payment processing ~2%**: paid by the **buyer** at checkout by default (flip a switch to cover it yourself).
> - **Payouts:** withdraw to **MoMo or bank**, flat **GH₵5**, minimum **GH₵50**, **next working day**.
> - **Open next step:** Nigeria (Ghana live now).

## Feature → rung map (all supported)
| Ladder rung | Paylead feature | Notes |
|---|---|---|
| Front-end guide (GH₵50→100) | **Digital product / Ebook** | Instant download after payment; add cover + price. |
| **U1** Toolkit bump (+GH₵50) | **Order bumps** | Tick-box add-on in checkout. |
| **U2** Cover pack bump (+GH₵30) | **Order bumps** | Add if Paylead allows multiple bumps; else cross-sell. |
| **U3** Product Vault (GH₵200) | **Upsells** (one-click after pay) | Offer right after they pay. |
| **U4** Starter Pack (GH₵75) | **Upsells** / alternate offer | Downsell once, no loop. |
| **U5** Method workshop (GH₵250) | **Digital product / Course** + **Email automations** | Deliver file/video; auto follow-up. |
| **U6** Inner Circle (GH₵40/mo) | **Subscriptions & memberships** / **Paid communities** | Monthly MoMo renewals; cancel anytime. |
| **U7** The System (GH₵1,500–3,000) | **Coaching & bookings**, **Services**, **Forms & scorecards**, **Invoices** | Application form → call → invoice. |
| **U8** Partner Team (50%) | **Affiliates** | "Let others promote for a commission you set. Paylead tracks every sale." |
| **U9** Licensing (GH₵400) | **Digital product** | Attach license PDF + the Vault files. |
| **U10** DFY setup (GH₵500–800) | **Services** / **Invoices** | Package + scope; invoice. |
| Traffic → close | **Payment links**, **Link-in-bio**, **Store**, **WhatsApp** share links | `wa.me`-style links; broadcasts "coming soon" — use manual/email/SMS now. |
| Recover lost sales | **Cart abandonment** (email 1h/1d/3d + SMS) | Turn on. |
| Track & test | **Analytics**, **Customers (CRM)**, **A/B testing** | Watch AOV + take-rates. |

**Fees affect your net:** at GH₵100 on Starter you keep **GH₵95** (4% + GH₵1), buyer adds ~2% processing. At Pro you keep **GH₵98**. Price with this in mind. Move to **Pro** once volume makes 2% cheaper than free's 4%+GH₵1.

---

## Setup order (do in this sequence)

### 1. Account + store
- Sign up free at **paylead.app** → no card. Your store link is live instantly: `yourstore.paylead.app`.
- Add your **store name, logo, about line, and MoMo payout details**.

### 2. Front-end product
- **Add product → Digital product / Ebook.**
- Title: *The GH₵1,000,000 AI Digital Product Cheat Code*.
- Upload `build/The-GH1M-AI-Cheat-Code.pdf`; add cover (`assets/flyers/cover-front.jpg`).
- Price **GH₵50** (early bird), plan the jump to **GH₵100**.
- Description: paste from `../marketing/sales-copy-and-scripts.md` §1 (swap "Selar" → "Paylead").
- Test checkout with **MTN MoMo** and a **card**.

### 3. Order bump — U1 Toolkit
- **Products → Order bumps** (or the product's bump settings). Add the Toolkit as an add-on **+GH₵50**.
- Label: `[YES! Add the Plug-and-Play Toolkit for Just +GH₵50]`. Copy in `../order-bump/README.md`.

### 4. Vault + downsell — U3 / U4
- Create **The Product Vault** digital product **GH₵200**; attach the Vault ZIP (see `../upsells/vault/`).
- Create **Starter Pack** **GH₵75**.
- Go to **Upsells** (one-click after payment): offer **Vault** after the guide is paid. Set **Starter Pack** as the downsell/alternate.

### 5. Method — U5
- Create **The Method** (course or digital video) **GH₵250**.
- Add an **email automation** / **SMS**: 24–72h after purchase, invite to The Method. Copy in `../upsells/upsell-copy.md` U5.

### 6. Inner Circle — U6
- Create a **Subscription / membership** **GH₵40/month** (MoMo renewals).
- Or a **paid WhatsApp community**. State **cancel anytime** on the page + receipts.

### 7. The System — U7 + DFY U10
- Create a **service / coaching booking** + a **Forms & scorecards** application form.
- Invoice via **Invoices** or a payment link. Cap seats honestly.

### 8. Affiliates — U8
- **Affiliates** → enable. Set the commission (**50%** to start), get the **invite link**.
- Share in `/welcome` and on the thank-you page. Assets: `../affiliate/`.
- **Verify** whether commission is calculated before/after Paylead fees (check the affiliate settings screen).

### 9. Payment links + bio
- Generate **payment links** per product for WhatsApp/Status DMs.
- Set your **Link-in-bio** / **Store** link for TikTok + Instagram bios.

### 10. Growth switches
- Turn on **Cart abandonment** (email + SMS).
- Turn on **Analytics**, watch take-rates, and **A/B test** the headline + price later.

---

## Manual MoMo fallback (network issues)
Paylead checkout already supports MTN MoMo, Telecel, AirtelTigo + card. If a buyer's network fails:
- Ask them to retry the **Paylead link**, or
- Take a **direct MoMo** transfer to your number, reference **CHEAT CODE**, screenshot, and **deliver the PDF manually within 60 seconds**. Log the sale so your numbers stay clean.

---

## Compliance on Paylead
- **Refund policy:** set it on the product/checkout and in your terms. Be explicit and fair for digital goods.
- **Affiliate disclosure:** "I earn 50% when you buy through my link — at no extra cost to you." Add to affiliate promo.
- **Continuity:** price, cadence, and **cancel-anytime** on the page + every receipt.
- **No fake proof / no fake scarcity.** Use Paylead's **real** analytics and real reviews only.
- **AI-art disclaimer** on any generated cover; verify artwork before publishing.

---

## Decisions to lock
- `[ ]` **Starter vs Pro vs Business**: start **Starter (free)**; move to **Pro** when 2% saves more than GH₵149/mo (roughly >GH₵7,250/mo at GH₵100/sale, accounting for the GH₵1), or when you need unlimited funnels/contacts.
- `[ ]` One order bump (U1) or add U2 too (if Paylead supports multiple).
- `[ ]` Vault delivery as **one ZIP** vs 5 files.
- `[ ]` System first shape: **cohort** or **DFY**.
- `[ ]` Refund + affiliate-disclosure wording.

Source facts: `paylead.app` (home + pricing, read Dec 2026). Fees/features can change — re-check before launch. © G. Abochie.
