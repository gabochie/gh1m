-- gh1m.gabochie.com — D1 migration 0005: payment source + manual claims + rate limits

-- ============ ACCESS GRANTS: allow Paddle as a source ============
-- SQLite cannot alter a CHECK constraint, so rebuild the table.
DROP INDEX IF EXISTS idx_grants_user;
DROP INDEX IF EXISTS idx_grants_status;
ALTER TABLE access_grants RENAME TO access_grants_legacy;

CREATE TABLE access_grants (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_key TEXT NOT NULL,
  source      TEXT NOT NULL DEFAULT 'manual'
              CHECK (source IN ('manual','paylead','paddle','code')),
  order_ref   TEXT,
  status      TEXT NOT NULL DEFAULT 'active'
              CHECK (status IN ('pending','active','revoked')),
  granted_at  INTEGER NOT NULL DEFAULT (unixepoch()),
  granted_by  TEXT,
  UNIQUE (user_id, product_key)
);

INSERT INTO access_grants (id, user_id, product_key, source, order_ref, status, granted_at, granted_by)
SELECT
  id,
  user_id,
  product_key,
  CASE WHEN source IN ('manual','paylead','paddle','code') THEN source ELSE 'manual' END,
  order_ref,
  status,
  granted_at,
  granted_by
FROM access_grants_legacy;

DROP TABLE access_grants_legacy;

CREATE INDEX IF NOT EXISTS idx_grants_user ON access_grants(user_id);
CREATE INDEX IF NOT EXISTS idx_grants_status ON access_grants(status);

-- ============ MANUAL PAYMENT CLAIMS ============
-- A structured record of a bank-transfer / Mobile Money claim so fulfilment is
-- not dependent on a WhatsApp thread.
CREATE TABLE IF NOT EXISTS manual_claims (
  id          TEXT PRIMARY KEY,
  email       TEXT NOT NULL,
  product_key TEXT NOT NULL,
  reference   TEXT,
  amount_ghs  INTEGER,
  note        TEXT,
  status      TEXT NOT NULL DEFAULT 'pending'
              CHECK (status IN ('pending','approved','rejected')),
  created_at  INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS idx_claims_status  ON manual_claims(status);
CREATE INDEX IF NOT EXISTS idx_claims_created ON manual_claims(created_at);

-- ============ RATE LIMITS (fixed window) ============
CREATE TABLE IF NOT EXISTS rate_limits (
  key          TEXT PRIMARY KEY,
  count        INTEGER NOT NULL DEFAULT 0,
  window_start INTEGER NOT NULL,
  expires_at   INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_rate_limits_expires ON rate_limits(expires_at);
