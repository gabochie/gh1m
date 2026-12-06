# Product 01 — The GH₵1,000,000 AI Digital Product Cheat Code

**Built product.** 12-page premium PDF + brand design system + order-bump toolkit + full upsell ladder (5-product Vault) + marketing + affiliate kit. **Sold on Paylead only.** Brand **G. Abochie.** Source `/public/gh1m/Raw`. Analysis kit `/public/gh1m/LAUNCH_KIT`. 

## Folder structure
```
01-GH1M-AI-DIGITAL-PRODUCT-CHEAT-CODE/
├── PRODUCT-BRIEF.md                 senior product one-pager
├── README.md                        this map
├── build/
│   └── The-GH1M-AI-Cheat-Code.pdf   ★ 12-page A5 PDF (weasyprint; embedded fonts; GH₵)
├── src/
│   ├── print.html                   12-page premium source
│   └── print.css                    design-system CSS (palette + type + @page A5)
├── preview/
│   ├── index.html                   browser gallery of the real 12 PDF pages
│   └── pages/                       page-01..12.png (150 DPI PDF renders)
├── design-system/
│   ├── BRAND.md                     brand + typography + layout spec
│   ├── palette.json                 extracted palette + semantic tokens
│   └── palette.swatch.png           swatch (per-cover + aggregate)
├── manuscript/
│   ├── manuscript.md                clean 12-page source (print-safe)
│   ├── flagship-manuscript.source.md source-faithful extract (verbatim; emoji variants)
│   └── ... (see LAUNCH_KIT appendix A)
├── assets/
│   ├── covers/                      9 original covers/flyers (copied, untouched)
│   ├── flyers/                      promo-vertical / promo-square / cover-front / affiliate-recruit
│   └── fonts/                       Marcellus + Playfair Display + CediFallback(₵)
├── order-bump/                      U1: GH₵+50 → GH₵150 toolkit (hooks + calculator)
├── upsells/                         ★ full value ladder: order bumps → post-purchase → continuity → high-ticket
│   ├── UPSELL-MAP.md                strategy, 10 offers, revenue model, build order, compliance
│   ├── upsell-copy.md               paste-ready copy for every rung
│   ├── vault/                       ★ U3/U4: 5 ready-to-sell products + rebrand/launch guide
│   │   ├── README.md
│   │   ├── REBRAND-AND-LAUNCH.md
│   │   ├── 01-nss-graduate-job-kit.md
│   │   ├── 02-japa-travel-checklist.md
│   │   ├── 03-ghanaian-meal-prep-fitness.md
│   │   ├── 04-land-renting-safety.md
│   │   └── 05-whatsapp-sales-scripts.md
│   └── post-purchase/               ★ U3/U4/U8 pages + Paylead wiring
│       ├── vault-offer.html         branded upsell page
│       ├── thank-you.html           branded thank-you + Vault + Partner
│       └── post-purchase-copy.md    copy + WhatsApp fallback + setup checklist
├── platform/
│   └── PAYLEAD-SETUP.md             ★ Paylead-only setup: features, fees, rung→feature map
├── marketing/ sales-copy-and-scripts.md  Paylead copy · order bump · WhatsApp · Reels · 7-day · 7 Quick Replies
└── affiliate/ affiliate-kit.md           50% kit · START_HERE · recruit · swipe
```

## Sell on Paylead (only)
Platform map + fees + setup order: [`platform/PAYLEAD-SETUP.md`](platform/PAYLEAD-SETUP.md). Paylead supports **order bumps, upsells, bundles, payment links, subscriptions, affiliates**, instant digital delivery, MoMo + card. No Selar needed.

## Rebuild the PDF (senior designer)
```bash
cd PRODUCTS/01-GH1M-AI-DIGITAL-PRODUCT-CHEAT-CODE
weasyprint src/print.html build/The-GH1M-AI-Cheat-Code.pdf
mutool draw -q -r 150 -o preview/pages/page-%02d.png build/The-GH1M-AI-Cheat-Code.pdf
qpdf --check build/The-GH1M-AI-Cheat-Code.pdf     # validate
```
- **12 pages, A5 (148×210mm), PDF-1.7, no encryption, no syntax errors, embedded subset fonts.**
- **Palette extracted from `assets/covers/*`** (`design-system/palette.json`); **₵ (U+20B5)** handled by `CediFallback.ttf`.
- **Print-safe** (emoji-free printed copy; emoji-rich versions in `manuscript/flagship-manuscript.source.md` + marketing).
- **No fake proof**; illustrative `[example]` marked; `[INSERT …]` placeholders to fill. See `PRODUCT-BRIEF.md` + `platform/PAYLEAD-SETUP.md`.

## Originals preserved
`/public/gh1m/Raw`, `/public/gh1m/1mcovers/` untouched. 
