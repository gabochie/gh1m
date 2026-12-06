import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { env } from 'cloudflare:workers';
import { FakeD1 } from '../helpers/fake-d1';
import {
  consumeLoginToken,
  createLoginToken,
  createSession,
  destroySession,
  getSessionUser,
  normalizeEmail,
  randomToken,
  sha256Hex,
} from '../../src/lib/auth';

let fake: FakeD1;

beforeEach(() => {
  fake = new FakeD1();
  (env as { DB?: unknown }).DB = fake;
});

afterEach(() => {
  vi.useRealTimers();
  delete (env as { DB?: unknown }).DB;
});

describe('normalizeEmail', () => {
  it('trims and lowercases a valid email', () => {
    expect(normalizeEmail('  G.Abochie@Example.COM ')).toBe('g.abochie@example.com');
  });

  it.each([null, undefined, 42, '', 'not-an-email', 'a@b', 'a b@c.com'])(
    'rejects invalid input %p',
    (value) => {
      expect(normalizeEmail(value)).toBeNull();
    }
  );
});

describe('crypto helpers', () => {
  it('sha256Hex matches the known SHA-256 vector for "abc"', async () => {
    expect(await sha256Hex('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'
    );
  });

  it('randomToken is URL-safe and unique', () => {
    const a = randomToken();
    const b = randomToken();
    expect(a).not.toBe(b);
    expect(a).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(a.length).toBeGreaterThanOrEqual(40);
  });
});

describe('magic-link tokens', () => {
  it('stores only the hash and consumes a token once', async () => {
    const raw = await createLoginToken('buyer@example.com');

    expect(fake.tables.login_tokens).toHaveLength(1);
    const stored = fake.tables.login_tokens[0];
    expect(stored.token_hash).toBe(await sha256Hex(raw));
    expect(stored.token_hash).not.toBe(raw);
    expect(stored.used_at).toBeNull();

    await expect(consumeLoginToken(raw)).resolves.toBe('buyer@example.com');
    await expect(consumeLoginToken(raw)).resolves.toBeNull();
  });

  it('rejects expired tokens', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));

    const raw = await createLoginToken('late@example.com');
    vi.setSystemTime(new Date('2026-01-01T00:16:00Z'));

    await expect(consumeLoginToken(raw)).resolves.toBeNull();
  });

  it('rejects unknown tokens', async () => {
    await expect(consumeLoginToken('not-a-real-token')).resolves.toBeNull();
  });
});

describe('sessions', () => {
  const user = {
    id: 'usr_1',
    email: 'member@example.com',
    name: 'Member',
    role: 'member',
    status: 'active',
    is_affiliate: 0,
    created_at: 0,
    last_login_at: null,
  };

  it('resolves the user for a live session', async () => {
    fake.seedUser(user);
    const sessionId = await createSession('usr_1');

    await expect(getSessionUser(sessionId)).resolves.toMatchObject({ id: 'usr_1' });
  });

  it('rejects expired sessions', async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-01-01T00:00:00Z'));
    fake.seedUser(user);
    const sessionId = await createSession('usr_1');

    vi.setSystemTime(new Date('2026-02-01T00:00:00Z'));

    await expect(getSessionUser(sessionId)).resolves.toBeNull();
  });

  it('destroySession revokes access', async () => {
    fake.seedUser(user);
    const sessionId = await createSession('usr_1');

    await destroySession(sessionId);

    await expect(getSessionUser(sessionId)).resolves.toBeNull();
  });
});
