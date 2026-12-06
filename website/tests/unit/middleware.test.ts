import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  getSessionUser: vi.fn(),
}));

vi.mock('../../src/lib/auth', () => ({
  SESSION_COOKIE: 'gh1m_session',
  getSessionUser: mocks.getSessionUser,
}));

import { harden, onRequest } from '../../src/middleware';

function user(overrides: Record<string, unknown> = {}) {
  return {
    id: 'usr_1',
    email: 'member@example.com',
    name: 'Member',
    role: 'member',
    status: 'active',
    is_affiliate: 0,
    created_at: 0,
    last_login_at: null,
    ...overrides,
  };
}

function context(path: string, sessionId?: string) {
  const url = new URL(`https://gh1m.test${path}`);
  return {
    url,
    locals: {} as Record<string, unknown>,
    cookies: {
      get: (name: string) => (sessionId && name === 'gh1m_session' ? { value: sessionId } : undefined),
    },
    redirect: (location: string, status = 302) =>
      new Response(null, { status, headers: { location } }),
  };
}

const next = vi.fn(async () => new Response('ok', { status: 200 }));

async function run(path: string, sessionId?: string): Promise<Response> {
  return (await onRequest(context(path, sessionId) as never, next)) as Response;
}

beforeEach(() => {
  mocks.getSessionUser.mockReset();
  next.mockClear();
});

describe('security headers', () => {
  it('adds the baseline hardening headers', () => {
    const response = harden(new Response('ok'));

    expect(response.headers.get('x-content-type-options')).toBe('nosniff');
    expect(response.headers.get('x-frame-options')).toBe('DENY');
    expect(response.headers.get('referrer-policy')).toBe('strict-origin-when-cross-origin');
    expect(response.headers.get('content-security-policy')).toContain("frame-ancestors 'none'");
  });

  it('does not overwrite headers already set by a route', () => {
    const response = harden(
      new Response('ok', { headers: { 'x-content-type-options': 'custom' } })
    );
    expect(response.headers.get('x-content-type-options')).toBe('custom');
  });
});

describe('route protection', () => {
  it('allows public routes without a session', async () => {
    const response = await run('/');

    expect(response.status).toBe(200);
    expect(next).toHaveBeenCalledOnce();
  });

  it('redirects anonymous visitors from /app to /login', async () => {
    const response = await run('/app/products?x=1');

    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe(
      `/login?next=${encodeURIComponent('/app/products?x=1')}`
    );
    expect(response.headers.get('x-frame-options')).toBe('DENY');
    expect(next).not.toHaveBeenCalled();
  });

  it('sends pending members to the activation page', async () => {
    mocks.getSessionUser.mockResolvedValue(user({ status: 'pending' }));
    const response = await run('/app', 'session-id');

    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe('/activate?pending=1');
  });

  it('lets active members into /app', async () => {
    mocks.getSessionUser.mockResolvedValue(user());
    const response = await run('/app', 'session-id');

    expect(response.status).toBe(200);
    expect(next).toHaveBeenCalledOnce();
  });

  it('redirects anonymous staff routes to /login', async () => {
    const response = await run('/admin/grants');

    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe('/login?next=%2Fadmin');
  });

  it('forbids members from /admin', async () => {
    mocks.getSessionUser.mockResolvedValue(user({ role: 'member' }));
    const response = await run('/admin', 'session-id');

    expect(response.status).toBe(403);
    expect(next).not.toHaveBeenCalled();
  });

  it('allows staff into /admin', async () => {
    mocks.getSessionUser.mockResolvedValue(user({ role: 'staff_admin' }));
    const response = await run('/admin', 'session-id');

    expect(response.status).toBe(200);
    expect(next).toHaveBeenCalledOnce();
  });

  it('ignores session lookup failures and treats the visitor as anonymous', async () => {
    mocks.getSessionUser.mockRejectedValue(new Error('db down'));
    const response = await run('/app', 'stale-session');

    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toContain('/login');
  });
});
