# Appendix C — GH₵1M Reverse-Engineering Calculator (Google Sheets) verbatim

Source `Raw` "Part 2." **Also the order-bump component.** Build in **Google Sheets** (phone or laptop) in **5 minutes**; sharing **"Anyone with the link can view"**; buyer taps **File > Make a Copy**; **link it inside your PDF**. Title in kit: **GH₵1M Reverse-Engineering Calculator & Math Sheet** / **GH₵1M Calculator**. (Source also said "**Notion** tracker" as an alternative; original low-hanging idea = "**spreadsheet or Notion tracker**" + "what-if" **high-ticket vs volume**.)

---

## Step 1: Set Up Your Input Cells (Rows 1–4)
- **Cell A1:** Target Annual Revenue (GH₵) | **Cell B1:** `1000000`
- **Cell A2:** Your Product Price (GH₵) | **Cell B2:** `100`  *(Buyers can change this to 50, 150, 250, etc.)*
- **Cell A3:** Estimated Conversion Rate (%) | **Cell B3:** `2%`  *(Standard warm WhatsApp/TikTok traffic rate)*

## Step 2: Paste These Exact Formulas (Rows 6–11)

| Row | Label (Column A) | Formula to Paste (Column B) | Output (at GH₵100 price) |
|---|---|---|---|
| 6 | Total Sales Needed (1 Year) | `=ROUNDUP(B1/B2, 0)` | 10,000 sales |
| 7 | Monthly Revenue Target (GH₵) | `=ROUND(B1/12, 0)` | GH₵83,333 |
| 8 | Monthly Sales Needed | `=ROUNDUP(B6/12, 0)` | 834 sales |
| 9 | Daily Revenue Target (GH₵) | `=ROUND(B1/365, 0)` | GH₵2,740 |
| 10 | Daily Sales Needed | `=ROUNDUP(B6/365, 0)` | 28 sales |
| 11 | Daily Link Clicks / Leads Needed | `=ROUNDUP(B10/B3, 0)` | 1,400 views/clicks |

## Step 3: Add a "Scenario Comparison Table" Below (Rows 14–18)

*Include this static reference table right below the calculator so buyers immediately see why raising prices or adding upsells makes the math easier:*

| Product Price | Daily Sales for GH₵1M/Yr | Monthly Sales Needed | Effort Level |
|---|---|---|---|
| GH₵50 | 55 sales/day | 1,667/month | High volume (needs viral TikTok/Reels) |
| GH₵100 | 28 sales/day | 834/month | Sweet spot (TikTok + WhatsApp Status) |
| GH₵250 | 11 sales/day | 334/month | Bundle offer (Guide + Templates) |
| GH₵500 | 6 sales/day | 167/month | Mini-course or group coaching |

---

## Core math restated (source)
- **GH₵1,000,000 ÷ 365 = GH₵2,739.72/day ≈ GH₵2,740.** Monthly **GH₵83,333.** 
- Total sales = target ÷ price; monthly = annual ÷ 12; daily = annual ÷ 365; **daily clicks/leads = daily sales ÷ conversion (2%).** 
- **GH₵1M in 12 months is just GH₵2,740 a day.** 10/day×GH₵100 = **GH₵30,000/month gross.** 
- **Calculator self-check (at defaults B1=1,000,000, B2=100, B3=2%):** Row6=10,000; Row7=83,333; Row8=834; Row9=2,740; Row10=28; Row11=1,400. *(If your sheet doesn't match these, check cells B1/B2/B3.)*
