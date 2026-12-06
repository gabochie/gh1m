import type { APIRoute } from 'astro';
import { createLoginToken, normalizeEmail } from '../../lib/auth';
import { ensureUser, getProduct, upsertPendingGrant } from '../../lib/db';
import { sendMagicLink } from '../../lib/email';

export const POST: APIRoute = async ({ request, url, redirect }) => {
  let data: FormData;
  try {
    data = await request.formData();
  } catch {
    return new Response('Bad request', { status: 400 });
  }

  const email = normalizeEmail(data.get('email'));
  const productKey = String(data.get('product') || '').trim();

  if (!email || !productKey) return redirect('/activate?error=missing', 303);

  const product = await getProduct(productKey);
  if (!product) return redirect('/activate?error=product', 303);

  const user = await ensureUser(email);
  await upsertPendingGrant(user.id, productKey, 'paylead');

  const token = await createLoginToken(email);
  const link = new URL('/api/auth/verify', url.origin);
  link.searchParams.set('token', token);
  link.searchParams.set('next', '/app');

  await sendMagicLink(email, link.toString());

  return redirect('/login?sent=1&activate=1', 303);
};
