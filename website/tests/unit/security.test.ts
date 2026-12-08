import { afterEach, describe, expect, it } from 'vitest';
import { env } from 'cloudflare:workers';
import { FakeD1 } from '../helpers/fake-d1';
import { clientIp, isSameOrigin, rateLimit } from '../../src/lib/security';

const req = (url: string, headers: Record<string, string> = {}) =>
  new Request(url, { method: 'POST', headers });

afterEach(() => {
  delete (env as { DB?: unknown }).DB;
});

describe('isSameOrigin', () => {
  it('allows a matching Origin', () => {
    expect(isSameOrigin(req('https://gh1m.gabochie.com/api/leads', { origin: 'https://gh1m.gabochie.com' }))).toBe(true);
  });

  it('rejects a foreign Origin', () => {
    expect(isSameOrigin(req('https://gh1m.gabochie.com/api/leads', { origin: 'https://evil.example' }))).toBe(false);
  });

  it('falls back to Referer when Origin is absent', () => {
    expect(isSameOrigin(req('https://gh1m.gabochie.com/api/leads', { referer: 'https://gh1m.gabochie.com/products' }))).toBe(true);
    expect(isSameOrigin(req('https://gh1m.gabochie.com/api/leads', { referer: 'https://evil.example/x' }))).toBe(false);
  });

  it('rejects cross-site Sec-Fetch-Site and allows non-browser clients', () => {
    expect(isSameOrigin(req('https://gh1m.gabochie.com/api/leads', { 'sec-fetch-site': 'cross-site' }))).toBe(false);
    expect(isSameOrigin(req('https://gh1m.gabochie.com/api/leads'))).toBe(true);
  });
});

describe('clientIp', () => {
  it('prefers the Cloudflare header', () => {
    expect(clientIp(req('https://x.test', { 'cf-connecting-ip': '203.0.113.7', 'x-forwarded-for': '10.0.0.1' }))).toBe('203.0.113.7');
  });

  it('falls back to the first forwarded address', () => {
    expect(clientIp(req('https://x.test', { 'x-forwarded-for': '10.0.0.1, 10.0.0.2' }))).toBe('10.0.0.1');
  });

  it('uses a stable placeholder when nothing is present', () => {
    expect(clientIp(req('https://x.test'))).toBe('unknown');
  });
});

describe('rateLimit', () => {
  it('fails open when the rate-limit table is unavailable', async () => {
    (env as { DB?: unknown }).DB = new FakeD1();
    const result = await rateLimit('test', 'ip', 5, 60);
    expect(result.allowed).toBe(true);
    expect(result.remaining).toBe(5);
  });
});
