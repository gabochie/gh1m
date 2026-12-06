import { defineMiddleware } from 'astro:middleware';
import { getSessionUser, SESSION_COOKIE } from './lib/auth';

const STAFF: string[] = ['super_admin', 'staff_admin'];

const BASE_SECURITY_HEADERS: Record<string, string> = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
  // Directive-level CSP; the page-level policy (scripts/styles) is emitted by
  // Astro's `security.csp` with per-page hashes. Header directives cover
  // embedding and legacy plugin surfaces that meta tags cannot.
  'Content-Security-Policy': "frame-ancestors 'none'; object-src 'none'; base-uri 'self'",
};

export function harden(response: Response): Response {
  for (const [name, value] of Object.entries(BASE_SECURITY_HEADERS)) {
    if (!response.headers.has(name)) response.headers.set(name, value);
  }
  if (import.meta.env.PROD && !response.headers.has('Strict-Transport-Security')) {
    response.headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  return response;
}

export const onRequest = defineMiddleware(async (context, next) => {
  const sessionId = context.cookies.get(SESSION_COOKIE)?.value;

  let user = null;
  if (sessionId) {
    try {
      user = await getSessionUser(sessionId);
    } catch {
      user = null;
    }
  }
  context.locals.user = user;

  const path = context.url.pathname;

  if (path.startsWith('/app')) {
    if (!user) {
      const nextPath = encodeURIComponent(path + context.url.search);
      return harden(context.redirect(`/login?next=${nextPath}`));
    }
    if (user.status !== 'active') return harden(context.redirect('/activate?pending=1'));
  }

  if (path.startsWith('/admin')) {
    if (!user) return harden(context.redirect('/login?next=%2Fadmin'));
    if (!STAFF.includes(user.role)) return harden(new Response('Forbidden', { status: 403 }));
  }

  return harden(await next());
});
