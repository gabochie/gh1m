-- gh1m.gabochie.com — D1 (SQLite) migration 0003: blog posts

CREATE TABLE IF NOT EXISTS posts (
  id          TEXT PRIMARY KEY,
  slug        TEXT NOT NULL UNIQUE,
  title       TEXT NOT NULL,
  description TEXT,
  body        TEXT NOT NULL,             -- HTML (same convention as lessons.body_md / emails)
  pub_date   INTEGER NOT NULL,          -- unix epoch seconds
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
);

CREATE INDEX IF NOT EXISTS idx_posts_pub ON posts (pub_date DESC);
