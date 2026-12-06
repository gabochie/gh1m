-- gh1m.gabochie.com — D1 (SQLite) migration 0001: initial schema
-- Apply: npx wrangler d1 migrations apply gh1m --remote
-- Local: npx wrangler d1 migrations apply gh1m --local
-- Seed (idempotent): npx wrangler d1 execute gh1m --remote --file=db/seed.sql

PRAGMA foreign_keys = ON;

-- ============ USERS & AUTH ============
CREATE TABLE IF NOT EXISTS users (
  id            TEXT PRIMARY KEY,
  email         TEXT NOT NULL UNIQUE,
  name          TEXT,
  role          TEXT NOT NULL DEFAULT 'member'
                CHECK (role IN ('super_admin','staff_admin','member')),
  status        TEXT NOT NULL DEFAULT 'pending'
                CHECK (status IN ('pending','active','suspended')),
  is_affiliate  INTEGER NOT NULL DEFAULT 0,
  created_at    INTEGER NOT NULL DEFAULT (unixepoch()),
  last_login_at INTEGER
);
CREATE INDEX IF NOT EXISTS idx_users_email  ON users(email);
CREATE INDEX IF NOT EXISTS idx_users_status ON users(status);

CREATE TABLE IF NOT EXISTS sessions (
  id         TEXT PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);

CREATE TABLE IF NOT EXISTS login_tokens (
  id         TEXT PRIMARY KEY,
  email      TEXT NOT NULL,
  token_hash TEXT NOT NULL UNIQUE,   -- SHA-256 of the raw token
  expires_at INTEGER NOT NULL,
  used_at    INTEGER,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS idx_login_tokens_hash ON login_tokens(token_hash);

-- Optional redeemable access codes (semi-auto fallback)
CREATE TABLE IF NOT EXISTS access_codes (
  id          TEXT PRIMARY KEY,
  code_hash   TEXT NOT NULL UNIQUE,
  product_key TEXT NOT NULL,
  max_uses    INTEGER NOT NULL DEFAULT 1,
  used_count  INTEGER NOT NULL DEFAULT 0,
  expires_at  INTEGER,
  created_at  INTEGER NOT NULL DEFAULT (unixepoch())
);

-- ============ COMMERCE (Paylead is source of truth) ============
CREATE TABLE IF NOT EXISTS products (
  id          TEXT PRIMARY KEY,
  key         TEXT NOT NULL UNIQUE,   -- guide | toolkit | vault | method | inner_circle
  title       TEXT NOT NULL,
  blurb       TEXT,
  price_ghs   INTEGER,                -- whole cedis (display only)
  paylead_url TEXT,                   -- Paylead product/payment link
  cover_url   TEXT,
  r2_key      TEXT,                   -- gated file in R2 (optional)
  visible     INTEGER NOT NULL DEFAULT 1,
  position    INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS access_grants (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  product_key TEXT NOT NULL,
  source      TEXT NOT NULL DEFAULT 'manual'
              CHECK (source IN ('manual','paylead','code')),
  order_ref   TEXT,
  status      TEXT NOT NULL DEFAULT 'active'
              CHECK (status IN ('pending','active','revoked')),
  granted_at  INTEGER NOT NULL DEFAULT (unixepoch()),
  granted_by  TEXT,
  UNIQUE (user_id, product_key)
);
CREATE INDEX IF NOT EXISTS idx_grants_user ON access_grants(user_id);
CREATE INDEX IF NOT EXISTS idx_grants_status ON access_grants(status);

-- ============ CONTENT ============
CREATE TABLE IF NOT EXISTS modules (
  id       TEXT PRIMARY KEY,
  title    TEXT NOT NULL,
  summary  TEXT,
  position INTEGER NOT NULL DEFAULT 0,
  visible  INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS lessons (
  id         TEXT PRIMARY KEY,
  module_id  TEXT NOT NULL REFERENCES modules(id) ON DELETE CASCADE,
  title      TEXT NOT NULL,
  position   INTEGER NOT NULL DEFAULT 0,
  video_url  TEXT,                    -- unlisted YouTube / Stream embed
  body_md    TEXT,                    -- optional written lesson
  r2_key     TEXT,                    -- optional gated attachment
  visible    INTEGER NOT NULL DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_lessons_module ON lessons(module_id);

CREATE TABLE IF NOT EXISTS schedule (
  id        TEXT PRIMARY KEY,
  title     TEXT NOT NULL,
  starts_at INTEGER,                  -- unix epoch
  ends_at   INTEGER,
  location  TEXT,
  join_url  TEXT,
  notes     TEXT,
  visible   INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS resources (
  id       TEXT PRIMARY KEY,
  title    TEXT NOT NULL,
  category TEXT,                      -- affiliate | product | swipe | template | other
  url      TEXT,
  r2_key   TEXT,
  visible  INTEGER NOT NULL DEFAULT 1,
  position INTEGER NOT NULL DEFAULT 0
);

-- ============ MISC ============
CREATE TABLE IF NOT EXISTS settings (
  key   TEXT PRIMARY KEY,
  value TEXT
);

CREATE TABLE IF NOT EXISTS audit_log (
  id         TEXT PRIMARY KEY,
  actor_id   TEXT,
  action     TEXT NOT NULL,
  target     TEXT,
  meta       TEXT,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);
CREATE INDEX IF NOT EXISTS idx_audit_created ON audit_log(created_at);
