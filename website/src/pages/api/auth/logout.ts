import type { APIRoute, AstroCookies } from 'astro';
import { destroySession, SESSION_COOKIE } from '../../../lib/auth';

async function logout(cookies: AstroCookies) {
  const sessionId = cookies.get(SESSION_COOKIE)?.value;
  if (sessionId) await destroySession(sessionId);
  cookies.delete(SESSION_COOKIE, { path: '/' });
}

export const POST: APIRoute = async ({ cookies, redirect }) => {
  await logout(cookies);
  return redirect('/', 303);
};

export const GET: APIRoute = async ({ cookies, redirect }) => {
  await logout(cookies);
  return redirect('/', 303);
};
