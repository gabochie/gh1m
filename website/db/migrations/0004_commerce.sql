-- gh1m.gabochie.com — D1 (SQLite) migration 0004: commerce fallbacks
-- Adds the Paddle checkout URL per product (alternative / backup checkout provider).

ALTER TABLE products ADD COLUMN paddle_url TEXT;
