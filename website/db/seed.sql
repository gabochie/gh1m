-- gh1m.gabochie.com — seed data (safe to re-run)
-- Replace every [PLACEHOLDER] with your real Paylead links/details.
-- Apply: npx wrangler d1 execute gh1m --remote --file=db/seed.sql

-- ============ PRODUCTS (display + Paylead links) ============
INSERT OR IGNORE INTO products (id,key,title,blurb,price_ghs,paylead_url,visible,position) VALUES
 ('prod_guide','guide','The GH₵1,000,000 AI Digital Product Cheat Code',
  '12-page playbook: the math, 10 niches, 3 AI prompts, first 10 sales on WhatsApp.',100,
  'https://gh1m.paylead.app/ssahia',1,1),
 ('prod_toolkit','toolkit','50 Viral Hooks & GH₵1M Calculator Toolkit',
  'Interactive GH₵1M Google Sheet + 50 viral TikTok/WhatsApp hooks.',150,
  'https://gh1m.paylead.app/sn3hzh',1,2),
 ('prod_vault','vault','The Product Vault',
  '5 complete, rebrand-able products you can sell this weekend.',200,
  'https://gh1m.paylead.app/rhd0tw',1,3),
 ('prod_method','method','The Method — AI Product Workshop',
  '60-minute over-the-shoulder build: your first product, start to finish.',250,
  'https://gh1m.paylead.app/ubbevy',1,4),
 ('prod_inner','inner_circle','The Inner Circle',
  'Monthly ready-to-sell product pack + live Q&A. Cancel anytime.',40,
  'https://gh1m.paylead.app/xw6ogv',1,5);

-- ============ COMMERCE FALLBACKS (Paddle + manual payment) ============
-- Paddle checkout URL per product (alternative / backup checkout).
-- Only fill in a placeholder; never overwrite a real URL you configured later.
UPDATE products SET paddle_url = '[PADDLE_CHECKOUT_URL_GUIDE]'
  WHERE key = 'guide' AND (paddle_url IS NULL OR paddle_url LIKE '[%');
UPDATE products SET paddle_url = '[PADDLE_CHECKOUT_URL_TOOLKIT]'
  WHERE key = 'toolkit' AND (paddle_url IS NULL OR paddle_url LIKE '[%');
UPDATE products SET paddle_url = '[PADDLE_CHECKOUT_URL_VAULT]'
  WHERE key = 'vault' AND (paddle_url IS NULL OR paddle_url LIKE '[%');
UPDATE products SET paddle_url = '[PADDLE_CHECKOUT_URL_METHOD]'
  WHERE key = 'method' AND (paddle_url IS NULL OR paddle_url LIKE '[%');
UPDATE products SET paddle_url = '[PADDLE_CHECKOUT_URL_INNER]'
  WHERE key = 'inner_circle' AND (paddle_url IS NULL OR paddle_url LIKE '[%');

-- ============ COURSE SHELL (fill video_url / body_md) ============
INSERT OR IGNORE INTO modules (id,title,summary,position,visible) VALUES
 ('mod_start','Start Here','How to use the portal and get your first result fast.',1,1),
 ('mod_factory','The 3-Hour AI Product Factory','Pick a niche and build a product with AI.',2,1),
 ('mod_sales','First 10 Sales','WhatsApp status + DM scripts, no paid ads.',3,1);

INSERT OR IGNORE INTO lessons (id,module_id,title,position,video_url,body_md,visible) VALUES
 ('les_welcome','mod_start','Welcome & quick start',1,NULL,'Start with Pages 5–9. Pick one niche and run the 3 prompts within 24 hours.',1),
 ('les_prompt1','mod_factory','Prompt 1 — find painful problems',1,NULL,'[Paste the product-idea prompt here or embed the walkthrough video.]',1),
 ('les_prompt2','mod_factory','Prompt 2 — write the product',2,NULL,'[Paste Prompt 2 / embed video.]',1),
 ('les_first10','mod_sales','First 10 sales script',1,NULL,'[Paste the 4-status WhatsApp sequence.]',1);

-- ============ RESOURCES (affiliate + swipe) ============
INSERT OR IGNORE INTO resources (id,title,category,url,visible,position) VALUES
 ('res_affiliate','Join the Partner Team (50%) — Paylead','affiliate','[PAYLEAD_AFFILIATE_URL]',1,1),
 ('res_swipe','Affiliate swipe & flyers','swipe','[GOOGLE_DRIVE_OR_R2_URL]',1,2),
 ('res_guide_aff','Affiliate quick-start guide','affiliate','[YOUR_GUIDE_URL]',1,3);

-- ============ SCHEDULE (fill dates) ============
-- starts_at/ends_at are unix timestamps; replace 0 with real times.
INSERT OR IGNORE INTO schedule (id,title,starts_at,ends_at,location,join_url,notes,visible) VALUES
 ('sch_office','Weekly Office Hours',0,0,'WhatsApp / Zoom','[JOIN_URL]','Bring one question. First come, first served.',1);

-- ============ SETTINGS ============
INSERT OR IGNORE INTO settings (key,value) VALUES
 ('site_title','gh1m.gabochie.com'),
 ('brand_name','G. Abochie'),
 ('support_whatsapp','[YOUR_WHATSAPP_NUMBER]'),
 ('paylead_store_url','[PAYLEAD_STORE_URL]'),
 ('affiliate_url','[PAYLEAD_AFFILIATE_URL]'),
 ('welcome_message','Welcome in. Start with Pages 5–9 today.'),
 ('manual_payment_info','[MANUAL_PAYMENT_INFO]');

-- ============ BLOG (notes / playbooks around the cheat code) ============
INSERT OR IGNORE INTO posts (id,slug,title,description,body,pub_date,created_at) VALUES
 ('post_1','gh1m-ai-cheat-code-launch',
  'The GH₵1M AI Cheat Code: what we built and why it works',
  'How the GH₵1,000,000 AI Digital Product Cheat Code was reverse-engineered — the maths, the niche, the AI prompts and the plan behind the 12-page cheat code.',
  '<p>We started with a simple question: how do you turn an AI subscription into a sellable product?</p><h2>The maths underneath it all</h2><p>GH₵1,000,000 a year breaks down to roughly GH₵2,740 per day, or 28 sales a day at GH₵100. The cheat code is not the maths — it is the practical map around it.</p><h2>Why WhatsApp, not ads</h2><p>The first sales never came from paid ads. They came from status + DMs to people who already trusted you. That is why the core product is WhatsApp-native.</p><h2>What you actually get</h2><p>A 12-page cheat code: the math, niches, copy-paste AI prompts, and first-sales scripts — then a ladder of bigger products beyond it.</p>',
  strftime('%s','2026-12-08 09:00:00'), unixepoch());
