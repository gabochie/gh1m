import type { APIRoute } from 'astro';
import { createLoginToken, normalizeEmail } from '../../lib/auth';
import { ensureUser, getProduct, trackEvent, upsertPendingGrant, type GrantSource } from '../../lib/db';
import { sendMagicLink } from '../../lib/email';
import { clientIp, isSameOrigin, logEvent, rateLimit } from '../../lib/security';
import { verifyTurnstile } from '../../lib/turnstile';

const SOURCES: GrantSource[] = ['paylead', 'paddle', 'manual', 'code'];

export const POST: APIRoute = async ({ request, url, redirect }) => {
  if (!isSameOrigin(request)) return new Response('Forbidden', { status: 403 });

  let data: FormData;
  try {
    data = await request.formData();
  } catch {
    return new Response('Bad request', { status: 400 });
  }

  const email = normalizeEmail(data.get('email'));
  const productKey = String(data.get('product') || '').trim();
  const requestedSource = String(data.get('source') || 'paylead').trim().toLowerCase() as GrantSource;
  const source: GrantSource = SOURCES.includes(requestedSource) ? requestedSource : 'paylead';
  const orderRef = String(data.get('reference') || '').trim() || null;

  if (!email || !productKey) return redirect('/activate?error=missing', 303);

  const product = await getProduct(productKey);
  if (!product || !product.visible) return redirect('/activate?error=product', 303);

  const ip = clientIp(request);
  const ipLimit = await rateLimit('activate:ip', ip, 10, 60 * 60);
  const emailLimit = await rateLimit('activate:email', email, 5, 60 * 60);
  if (!ipLimit.allowed || !emailLimit.allowed) {
    logEvent('activate.rate_limited', { ip });
    return redirect('/activate?error=rate', 303);
  }

  if (!(await verifyTurnstile(request, data.get('cf-turnstile-response')))) {
    return redirect('/activate?error=turnstile', 303);
  }

  const user = await ensureUser(email);
  await upsertPendingGrant(user.id, productKey, source, orderRef);

  const token = await createLoginToken(email);
  const link = new URL('/api/auth/verify', url.origin);
  link.searchParams.set('token', token);
  link.searchParams.set('next', '/app');

  const result = await sendMagicLink(email, link.toString());
  await trackEvent('activation.requested', '/activate', { product: productKey, source });
  logEvent('activate.created', {
    product: productKey,
    source,
    hasReference: !!orderRef,
    emailOk: result.ok,
    emailDev: !!result.dev,
    error: result.error ?? null,
  });

  return redirect('/login?sent=1&activate=1', 303);
};
