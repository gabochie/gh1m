import type { APIRoute } from 'astro';
import { createLoginToken, normalizeEmail } from '../../../lib/auth';
import { sendMagicLink } from '../../../lib/email';

export const POST: APIRoute = async ({ request, url, redirect }) => {
  let data: FormData;
  try {
    data = await request.formData();
  } catch {
    return new Response('Bad request', { status: 400 });
  }

  const email = normalizeEmail(data.get('email'));
  if (!email) return redirect('/login?error=missing', 303);

  const nextRaw = String(data.get('next') || '/app');
  const next = nextRaw.startsWith('/') ? nextRaw : '/app';

  const token = await createLoginToken(email);
  const link = new URL('/api/auth/verify', url.origin);
  link.searchParams.set('token', token);
  link.searchParams.set('next', next);

  await sendMagicLink(email, link.toString());

  return redirect('/login?sent=1', 303);
};

export const GET: APIRoute = async ({ redirect }) => redirect('/login', 303);
