# Post-purchase upsell + thank-you — how to wire it on Paylead

Two ready pages in this folder: [`vault-offer.html`](vault-offer.html) and [`thank-you.html`](thank-you.html). Branded, mobile-first, self-contained (no external assets). Use them two ways:

- **Option A (recommended): Paylead native Upsells.** Turn on **Upsells** on the flagship product and offer **The Product Vault (GH₵200)** right after payment — Paylead handles the one-click. Use the copy below in the upsell/offer fields. The HTML pages are your **copy source + optional hosted bonus page**.
- **Option B: hosted page.** Host `vault-offer.html` / `thank-you.html` on any static host (or Paylead custom HTML / page editor) and point your checkout's thank-you/success step or WhatsApp link at them.

## Placeholders to replace
| Placeholder | Put here |
|---|---|
| `[PAYLEAD_VAULT_LINK]` | Paylead product/payment link for **The Product Vault (GH₵200)** |
| `[PAYLEAD_DOWNSELL_LINK]` | Paylead link for **Starter Pack (GH₵75)** |
| `[CONTINUE_LINK]` | Your download/thank-you URL |
| `[PAYLEAD_AFFILIATE_LINK]` | Paylead affiliate invite link (50%) |
| `[YOUR WHATSAPP NUMBER]` | Your WhatsApp number, country code |

---

## A. Vault upsell copy (use in Paylead Upsell / offer fields)

**Title:** `Wait — want 5 products you can sell this weekend?`
**Subtitle:** `The Vault is the done-for-you inventory: 5 complete, rebrand-able Ghanaian products. Add your name, price, sell.`
**Price:** `GH₵200` (anchor: `5 products x GH₵100 DIY = GH₵500`)
**Bullets:**
- All 5 complete products (NSS Job Kit, Japa Checklist, Meal-Prep Guide, Land & Renting Safety, WhatsApp Scripts)
- Rebrand with your name + logo and resell as yours
- Rebrand & launch guide included
- Instant download
**Primary button:** `[YES — Add The Product Vault for GH₵200]`
**Decline button:** `No thanks, take me to my download`
**Downsell (if declined):** `Not ready for all 5? Get the 3-product Starter Pack for GH₵75.` → `[PAYLEAD_DOWNSELL_LINK]`
**Fine print:** `Separate add-on purchase. One-time price. Instant delivery. Results depend on your execution.`

---

## B. Thank-you page copy (core blocks)

**Headline:** `You're in. Your cheat code is on its way.`
**Sub:** `Thank you for taking action instead of scrolling. Here's exactly what to do next — two minutes.`
**Access steps:**
1. Check your download/email — your PDF arrives instantly after payment. Check spam if missing.
2. If you added the Toolkit bump, your calculator + 50 hooks are in the same delivery.
3. Start with Pages 5–9 today. Pick one niche and run the 3 AI prompts within 24 hours.
**Then:** inline Vault upsell (block A) + Partner Team + support.

---

## C. WhatsApp fallback (if the native upsell isn't shown)

Send **within 10 minutes** of a confirmed Paylead sale. Do not charge twice — this is a separate purchase link.

> "Welcome in, [FIRST NAME]. Your cheat code is ready — check your download/email. Quick question: do you want **5 done-for-you products you can rebrand and sell**? The **Product Vault** is GH₵200 (doing them yourself would be GH₵500+). Here's the link if you're interested: [PAYLEAD_VAULT_LINK]. If not, all good — start on Pages 5–9 today."

**If no reply after 24h (one follow-up only):**
> "Hey [FIRST NAME], just leaving this here so it's not lost: the **Product Vault (5 rebrand-able products, GH₵200)** — [PAYLEAD_VAULT_LINK]. Either way, enjoy the guide and go execute."

**Downsell (only if they say 'too much' / hesitate):**
> "Totally fair. There's a smaller option — the **3-product Starter Pack for GH₵75**: [PAYLEAD_DOWNSELL_LINK]. Same idea, just start with three."

---

## D. Partner Team invite (free; include on thank-you + `/welcome`)
> "Want to make your money back twice? Join the **Partner Team** free and earn **50%** on every sale through your unique link. Reply **PARTNER** or sign up here: [PAYLEAD_AFFILIATE_LINK]."

---

## E. Paylead setup checklist for this flow
- [ ] Paylead product **The Product Vault — GH₵200** created, digital download attached.
- [ ] Paylead product **Starter Pack — GH₵75** created.
- [ ] **Upsells** enabled on the flagship → offer Vault; set Starter Pack as alternate/downsell.
- [ ] **Affiliates** enabled; 50% set; invite link copied into `[PAYLEAD_AFFILIATE_LINK]`.
- [ ] Buttons/placeholders replaced in both HTML files.
- [ ] Test the full path: buy guide → see/enable upsell → receive files → thank-you shows Vault + Partner.
- [ ] Disclosure lines present (affiliate, one-time/refund, "target not guarantee").

---

## F. Honesty guardrails
- **No fake proof / no fake scarcity.** Only real reviews and real caps.
- **Downsell once.** If declined, end. Never loop or re-charge.
- **Disclose affiliate** ("I earn 50% when you buy through my link").
- **Keep disclaimers** inside the Vault products (career/immigration/health/legal).
- **Refund policy** stated on the Paylead product + terms.

© G. Abochie. See [`../UPSELL-MAP.md`](../UPSELL-MAP.md) (strategy) and [`../vault/`](../vault/) (the 5 products).
