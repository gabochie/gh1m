import { config, db, now } from './db';

/** Structured, single-line logs so Cloudflare Workers Logs can filter by event. */
export function logEvent(event: string, data: Record<string, unknown> = {}): void {
  try {
    console.log(JSON.stringify({ ts: new Date().toISOString(), event, ...data }));
  } catch {
    // Logging must never break a request.
  }
}

/** Best-effort client IP for rate limiting (Cloudflare sets this header). */
export function clientIp(request: Request): string {
  const cf = request.headers.get('cf-connecting-ip');
  if (cf) return cf.trim();
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) return forwarded.split(',')[0]!.trim();
  return 'unknown';
}

/**
 * Same-origin guard for state-changing requests.
 * Modern browsers send Origin on POST; fall back to Referer / Sec-Fetch-Site.
 * Requests from non-browser clients (no headers) are allowed so local CLI/tests work.
 */
export function isSameOrigin(request: Request): boolean {
  const url = new URL(request.url);
  const origin = request.headers.get('origin');
  if (origin) {
    try {
      return new URL(origin).host === url.host;
    } catch {
      return false;
    }
  }
  const referer = request.headers.get('referer');
  if (referer) {
    try {
      return new URL(referer).host === url.host;
    } catch {
      return false;
    }
  }
  const site = request.headers.get('sec-fetch-site');
  if (site && site !== 'same-origin' && site !== 'none') return false;
  return true;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfter: number;
}

/**
 * Fixed-window rate limit stored in D1.
 * Fails open if the table is unavailable so a migration problem cannot take
 * the whole site down.
 */
export async function rateLimit(
  scope: string,
  identifier: string,
  limit: number,
  windowSeconds: number
): Promise<RateLimitResult> {
  const t = now();
  const windowStart = Math.floor(t / windowSeconds) * windowSeconds;
  const expiresAt = windowStart + windowSeconds;
  const key = `${scope}:${windowStart}:${identifier}`;

  try {
    await db()
      .prepare(
        `INSERT INTO rate_limits (key, count, window_start, expires_at) VALUES (?, 1, ?, ?)
         ON CONFLICT(key) DO UPDATE SET count = count + 1`
      )
      .bind(key, windowStart, expiresAt)
      .run();

    const row = await db()
      .prepare('SELECT count FROM rate_limits WHERE key = ?')
      .bind(key)
      .first<{ count: number }>();

    const count = row?.count ?? 1;
    return {
      allowed: count <= limit,
      remaining: Math.max(0, limit - count),
      retryAfter: Math.max(1, expiresAt - t),
    };
  } catch (err) {
    logEvent('rate_limit.error', { scope, error: err instanceof Error ? err.message : 'unknown' });
    return { allowed: true, remaining: limit, retryAfter: 0 };
  }
}

/* ---------------- crypto helpers ---------------- */

const encoder = new TextEncoder();

/** HMAC-SHA256 as a lowercase hex string (Workers + Node both support Web Crypto). */
export async function hmacSha256Hex(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const signature = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
  return Array.from(new Uint8Array(signature))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

/** Constant-time comparison for short secrets/signatures. */
export function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i += 1) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

/** Sign an email address for a one-click unsubscribe link. Null when no session secret is set. */
export async function signUnsubscribeToken(email: string): Promise<string | null> {
  const secret = String((config() as unknown as Record<string, unknown>).SESSION_SECRET || '');
  if (!secret) return null;
  return hmacSha256Hex(secret, `unsubscribe:${email.trim().toLowerCase()}`);
}

/** Verify an unsubscribe token in constant time. */
export async function verifyUnsubscribeToken(email: string, token: string): Promise<boolean> {
  const expected = await signUnsubscribeToken(email);
  return !!expected && safeEqual(expected, token.trim().toLowerCase());
}

/** Verify a signed webhook body: `sha256=<hex>` or the bare hex digest. */
export async function verifyHmacSignature(
  secret: string,
  rawBody: string,
  header: string | null,
  prefix = 'sha256='
): Promise<boolean> {
  if (!secret || !header) return false;
  const provided = header.trim().toLowerCase();
  const expected = await hmacSha256Hex(secret, rawBody);
  if (provided.startsWith(prefix)) {
    return safeEqual(provided.slice(prefix.length), expected);
  }
  return safeEqual(provided, expected);
}

/**
 * Verify a Paddle Billing webhook signature.
 * Header shape: `ts=1671552777;h1=<hex>`, signed payload `${ts}:${rawBody}`.
 * Rejects timestamps older/newer than five minutes to prevent replay.
 */
export async function verifyPaddleSignature(
  rawBody: string,
  header: string | null,
  secret: string,
  toleranceSeconds = 300
): Promise<boolean> {
  if (!secret || !header) return false;
  const parts = new Map<string, string>();
  for (const chunk of header.split(';')) {
    const idx = chunk.indexOf('=');
    if (idx > 0) parts.set(chunk.slice(0, idx).trim(), chunk.slice(idx + 1).trim());
  }
  const ts = parts.get('ts');
  const h1 = parts.get('h1');
  if (!ts || !h1 || !/^\d+$/.test(ts)) return false;

  const timestamp = Number(ts);
  if (!Number.isFinite(timestamp)) return false;
  if (Math.abs(now() - timestamp) > toleranceSeconds) return false;

  const expected = await hmacSha256Hex(secret, `${ts}:${rawBody}`);
  return safeEqual(h1.toLowerCase(), expected);
}

/** True when a provided secret matches the configured value (constant time). */
export function secretMatches(provided: string | null | undefined, expected: string | null | undefined): boolean {
  if (!provided || !expected) return false;
  return safeEqual(provided.trim(), expected.trim());
}
