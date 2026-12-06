# gh1m — Reverse-Engineer GH₵1,000,000 in 1 Year

Senior-built digital-product kit. Core offer **The GH₵1,000,000 AI Digital Product Cheat Code** by **G. Abochie**. Ghana · MoMo · Free AI · WhatsApp. **Sold on Paylead only.** **GH₵1M in 12 months = GH₵2,740 a day.**

## Structure
```
/public/gh1m/
├── Raw                 original source conversation (untouched)
├── 1mcovers/           9 original generated covers/flyers (untouched)
├── PRODUCTS/            ★ built digital products → see PRODUCTS/README.md
│   └── 01-GH1M-AI-DIGITAL-PRODUCT-CHEAT-CODE/
│        12-page PDF + design system + order bump + full upsell ladder
│        (5-product Vault + post-purchase pages) + marketing + affiliate + Paylead setup
├── LAUNCH_KIT/          extracted kit: PRODUCTS / IDEAS / RESOURCES + LAUNCH plan + appendix A–F
├── website/             ★ gh1m.gabochie.com MVP — plan, D1 schema, seed, deploy guide
└── README.md            this map
```

## Start
- **Built product PDF:** `PRODUCTS/01-GH1M-AI-DIGITAL-PRODUCT-CHEAT-CODE/build/The-GH1M-AI-Cheat-Code.pdf`. 
- **Sell on Paylead:** `PRODUCTS/01-.../platform/PAYLEAD-SETUP.md`. 
- **Upsell ladder + 5-product Vault:** `PRODUCTS/01-.../upsells/` + `upsells/vault/`. 
- **Brand + palette (from covers):** `PRODUCTS/01-.../design-system/`. 
- **Product brief:** `PRODUCTS/01-.../PRODUCT-BRIEF.md`. 
- **Everything extracted:** `LAUNCH_KIT/PRODUCTS.md`, `IDEAS.md`, `RESOURCES.md`. 
- **Launch today:** `LAUNCH_KIT/LAUNCH.md`. 
- **Website MVP (gh1m.gabochie.com):** `website/PLAN.md` (architecture, access flow, phases) · `website/DEPLOY.md` (step-by-step) · `website/db/migrations/` (D1) · `website/db/seed.sql`.
- **Tests + CI/CD:** `website/tests/` (Vitest + Playwright) · `.github/workflows/` (`ci`, `deploy`, `codeql`) · `.github/dependabot.yml`.

## Rebuild PDF
```bash
cd PRODUCTS/01-GH1M-AI-DIGITAL-PRODUCT-CHEAT-CODE
weasyprint src/print.html build/The-GH1M-AI-Cheat-Code.pdf
```

## Honesty
Truthful claims only · no fabricated proof · no invented URLs · reverse-engineered target not guarantee · verify AI artwork · fill `[INSERT …]`. © G. Abochie. All Rights Reserved.
