import { db, newId, now, type UserRow } from './db';

export const SESSION_COOKIE = 'gh1m_session';
const SESSION_TTL = 60 * 60 * 24 * 30; // 30 days
const TOKEN_TTL = 60 * 15; // 15 minutes

export function normalizeEmail(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const email = value.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;
}

function b64url(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function randomToken(): string {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return b64url(bytes);
}

export async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/* ---------------- magic-link tokens ---------------- */

export async function createLoginToken(email: string): Promise<string> {
  const raw = randomToken();
  const hash = await sha256Hex(raw);
  await db()
    .prepare('INSERT INTO login_tokens (id, email, token_hash, expires_at) VALUES (?, ?, ?, ?)')
    .bind(newId('tok'), email, hash, now() + TOKEN_TTL)
    .run();
  return raw;
}

export async function consumeLoginToken(raw: string): Promise<string | null> {
  const hash = await sha256Hex(raw);
  const row = await db()
    .prepare('SELECT id, email, expires_at, used_at FROM login_tokens WHERE token_hash = ?')
    .bind(hash)
    .first<{ id: string; email: string; expires_at: number; used_at: number | null }>();
  if (!row || row.used_at || row.expires_at < now()) return null;
  await db().prepare('UPDATE login_tokens SET used_at = ? WHERE id = ?').bind(now(), row.id).run();
  return row.email;
}

/* ---------------- sessions ---------------- */

export async function createSession(userId: string): Promise<string> {
  const id = randomToken();
  await db()
    .prepare('INSERT INTO sessions (id, user_id, expires_at) VALUES (?, ?, ?)')
    .bind(id, userId, now() + SESSION_TTL)
    .run();
  return id;
}

export async function getSessionUser(sessionId: string): Promise<UserRow | null> {
  const row = await db()
    .prepare(
      `SELECT u.* FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.id = ? AND s.expires_at > ?`
    )
    .bind(sessionId, now())
    .first<UserRow>();
  return row ?? null;
}

export async function destroySession(sessionId: string): Promise<void> {
  await db().prepare('DELETE FROM sessions WHERE id = ?').bind(sessionId).run();
}

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    secure: import.meta.env.PROD,
    sameSite: 'lax' as const,
    path: '/',
    maxAge: SESSION_TTL,
  };
}
