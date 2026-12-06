# Brand & Design System — GH₵1M AI Digital Product Cheat Code

Senior-product-builder / senior-graphic-designer / PDF-designer spec. Brand: **G. Abochie.** Product: **The GH₵1,000,000 AI Digital Product Cheat Code.** Market: **Ghana.** Currency: **GH₵.**

## Color palette (extracted from covers — `palette.json`, `palette.swatch.png`)

Method: k-means (k=8) over all 9 covers. Roles are designer-assigned; **verify**. 

| Token | Hex | Role |
|---|---|---|
| **forest-ink** | `#061E1A` | Primary dark; cover bg; headings; body text |
| **deep-forest** | `#102D27` | Secondary dark; panels/cards |
| **canopy** | `#204338` | Tertiary; borders; table header; success |
| **muted-sage** | `#4B5E4F` | Muted text on dark; captions; secondary borders |
| **sage** | `#778D77` | Secondary accent; dividers; keylines; eyebrows |
| **pale-sage** | `#ACC4B9` | Soft accent; zebra; hairlines |
| **gold** | `#CFB560` | **Accent/CTA**; GH₵; 'CHEAT CODE'; keylines; Ghana-gold |
| **paper** | `#F0F1EE` | Light surface; inner page bg |
| **cream-gold** | `#FBF8EB` | Warm cream; panels; highlights (aliases `#EFE7BE #F2EAC3 #F7EECC #E8DDA7`…) |
| **on-dark** | `#F0F1EE` | Text on dark (+`#FFFFFF`) |
| **on-light** | `#061E1A` | Text on light |
| **gold-on-light** | `#8A7333` | Gold text for contrast on light |

Semantic (see JSON `semantic`). **Green + gold = Ghana.** No red. Contrast checked for body text on paper/forest.

## Typography (local, OFL; fallbacks)

- **Display / Headings:** **Marcellus** (`assets/fonts/Marcellus-Regular.ttf`) → fallback serif. *Premium, high-contrast.*
- **Pull-quotes / italic accent:** **Playfair Display** + **PlayfairDisplay-Italic** (`assets/fonts/PlayfairDisplay*.ttf`).
- **Body / UI:** **Open Sans** (system `/usr/share/fonts/opensans`; fallback sans). 
  *Source instructs mobile readability: 14–16pt, short lines; print equivalent ~10.5–12pt A5.*
- Scale (A5 148×210mm, ~34-38 chars/line): H1 22pt, H2 15pt, H3 12pt, body 10.5–11pt, small 8.5pt, eyebrow 8pt caps tracking. Leading 1.5 body.

## Layout & print specs (premium ebook)

- **Format:** **12 pages**, **A5** (148×210 mm) portrait; **digital-first, phone-readable**; single column; generous margins (15mm; 18mm outer, 13mm inner). 
- **Page 1 cover:** full-bleed dark; title Marcellus; subtitle; `By G. Abochie`. **Page 12 back:** dark; `YOU HAVE THE CHEAT CODE. NOW EXECUTE.`; 3 steps; gold keyline. 
- **Inner pages (2–11):** paper bg; forest headings; gold accents; footer `The GH₵1,000,000 AI Digital Product Cheat Code · G. Abochie` + `Page N of 12`. 
- **Tables:** canopy header, gold keyline, pale-sage zebra. **Callouts:** deep-forest/cream-gold panels; gold left keyline. **Numbers:** gold. 
- **Export:** **PDF Standard (print-quality, text-selectable, embedded fonts, full-bleed covers)**; `The-GH1M-AI-Cheat-Code.pdf`. 
- **Mobile-first** + **print-ready.** 

## Voice & content (source-faithful)

Punchy, no fluff, Ghanaian context, **3-step Quick Action Checklist** endings; **not scam**; honest claims; **no fake proof** (annotate illustrative examples); `appendix/LAUNCH_KIT`. See `manuscript/manuscript.md`.

## Asset inventory

`assets/covers/` (9 originals, untouched + copied), `assets/flyers/`, `assets/fonts/`, `design-system/palette.{json,md,swatch.png}`, `src/print.{html,css}`, `build/`. Source conversation `/public/gh1m/Raw`; kit `/public/gh1m/LAUNCH_KIT`.
