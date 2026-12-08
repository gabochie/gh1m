-- gh1m.gabochie.com — D1 migration 0006: growth, retention and automation
-- Safe additive migration: no existing rows are rewritten.

-- ============ LEAD NURTURE / UNSUBSCRIBE ============
ALTER TABLE leads ADD COLUMN nurture_stage    INTEGER NOT NULL DEFAULT 0;
ALTER TABLE leads ADD COLUMN last_nurtured_at INTEGER;
ALTER TABLE leads ADD COLUMN unsubscribed_at  INTEGER;

CREATE INDEX IF NOT EXISTS idx_leads_nurture
  ON leads (nurture_stage, created_at);

-- ============ PADDLE PRICE MAPPING ============
ALTER TABLE products ADD COLUMN paddle_price_id TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS idx_products_paddle_price
  ON products (paddle_price_id)
  WHERE paddle_price_id IS NOT NULL;

-- ============ WEBHOOK IDEMPOTENCY ============
CREATE TABLE IF NOT EXISTS webhook_events (
  id         TEXT PRIMARY KEY,
  provider   TEXT NOT NULL,
  event_type TEXT NOT NULL,
  status     TEXT NOT NULL DEFAULT 'received',
  message    TEXT,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS idx_webhook_events_created ON webhook_events(created_at);

-- ============ FIRST-PARTY CONVERSION EVENTS ============
-- Privacy-friendly: no cookies, no personal data, just a named event + page.
CREATE TABLE IF NOT EXISTS events (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL,
  path       TEXT,
  meta       TEXT,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS idx_events_name_created ON events (name, created_at);
