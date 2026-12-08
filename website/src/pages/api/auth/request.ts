import type { APIRoute } from 'astro';
import { createLoginToken, normalizeEmail } from '../../../lib/auth';
import { sendMagicLink } from '../../../lib/email';
import { clientIp, isSameOrigin, logEvent, rateLimit } from '../../../lib/security';
import { verifyTurnstile } from '../../../lib/turnstile';

export const POST: APIRoute = async ({ request, url, redirect }) => {
  if (!isSameOrigin(request)) return new Response('Forbidden', { status: 403 });

  let data: FormData;
  try {
    data = await request.formData();
  } catch {
    return new Response('Bad request', { status: 400 });
  }

  const email = normalizeEmail(data.get('email'));
  if (!email) return redirect('/login?error=missing', 303);

  const ip = clientIp(request);
  const ipLimit = await rateLimit('login:ip', ip, 15, 60 * 60);
  const emailLimit = await rateLimit('login:email', email, 5, 15 * 60);
  if (!ipLimit.allowed || !emailLimit.allowed) {
    logEvent('auth.request.rate_limited', { ip });
    return redirect('/login?error=rate', 303);
  }

  if (!(await verifyTurnstile(request, data.get('cf-turnstile-response')))) {
    return redirect('/login?error=turnstile', 303);
  }

  const nextRaw = String(data.get('next') || '/app');
  const next = nextRaw.startsWith('/') ? nextRaw : '/app';

  const token = await createLoginToken(email);
  const link = new URL('/api/auth/verify', url.origin);
  link.searchParams.set('token', token);
  link.searchParams.set('next', next);

  const result = await sendMagicLink(email, link.toString());
  logEvent('auth.request.sent', { ok: result.ok, dev: !!result.dev, error: result.error ?? null });

  return redirect('/login?sent=1', 303);
};

export const GET: APIRoute = async ({ redirect }) => redirect('/login', 303);
