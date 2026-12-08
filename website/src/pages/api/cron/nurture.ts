import type { APIRoute } from 'astro';
import { config } from '../../../lib/db';
import { runNurture } from '../../../lib/nurture';
import { isSameOrigin, logEvent, secretMatches } from '../../../lib/security';

const STAFF = ['super_admin', 'staff_admin'];

function envString(key: string): string {
  const value = (config() as unknown as Record<string, unknown>)[key];
  return typeof value === 'string' ? value.trim() : '';
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

/**
 * Send due day-2 / day-7 lead follow-ups.
 *
 * Auth: `x-maintenance-token: $MAINTENANCE_TOKEN` (for GitHub Actions or an
 * external cron), or a signed-in staff admin using the Growth page.
 */
export const POST: APIRoute = async ({ request, url, locals, redirect }) => {
  const expected = envString('MAINTENANCE_TOKEN');
  const tokenOk = secretMatches(request.headers.get('x-maintenance-token'), expected);

  if (!tokenOk) {
    if (!isSameOrigin(request)) return new Response('Forbidden', { status: 403 });
    const actor = locals.user;
    if (!actor || !STAFF.includes(actor.role)) return new Response('Forbidden', { status: 403 });
  }

  const requested = Number(url.searchParams.get('limit') || '50');
  const limit = Number.isFinite(requested) ? Math.min(Math.max(Math.round(requested), 1), 100) : 50;

  try {
    const result = await runNurture(url.origin, limit);
    if (tokenOk) return json({ ok: true, ...result });
    return redirect('/admin/growth?ok=nurture', 303);
  } catch (err) {
    logEvent('nurture.error', { error: err instanceof Error ? err.message : 'unknown' });
    if (tokenOk) return json({ ok: false, error: 'nurture_failed' }, 500);
    return redirect('/admin/growth?error=nurture', 303);
  }
};
