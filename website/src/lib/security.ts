import { db, now } from './db';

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
