import type { APIRoute } from 'astro';
import { consumeLoginToken, createSession, SESSION_COOKIE, sessionCookieOptions } from '../../../lib/auth';
import { ensureUser, promoteOwnerIfNeeded, touchLogin } from '../../../lib/db';

export const GET: APIRoute = async ({ url, cookies, redirect }) => {
  const token = url.searchParams.get('token');
  const nextRaw = url.searchParams.get('next') || '/app';
  const next = nextRaw.startsWith('/') ? nextRaw : '/app';

  if (!token) return redirect('/login?error=missing', 303);

  const email = await consumeLoginToken(token);
  if (!email) return redirect('/login?error=expired', 303);

  let user = await ensureUser(email);
  user = await promoteOwnerIfNeeded(user);
  await touchLogin(user.id);

  const sessionId = await createSession(user.id);
  cookies.set(SESSION_COOKIE, sessionId, sessionCookieOptions());

  if (user.status !== 'active' && next.startsWith('/app')) return redirect('/activate?pending=1', 303);
  return redirect(next, 303);
};
