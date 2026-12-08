import type { APIRoute } from 'astro';
import { audit, cleanupExpired, config } from '../../../lib/db';
import { isSameOrigin, logEvent } from '../../../lib/security';

const STAFF = ['super_admin', 'staff_admin'];

export const POST: APIRoute = async ({ request, locals, redirect }) => {
  const token = request.headers.get('x-maintenance-token');
  const expected = String((config() as unknown as Record<string, unknown>).MAINTENANCE_TOKEN || '');
  const tokenOk = !!expected && token === expected;

  const actor = locals.user;
  if (!tokenOk) {
    if (!isSameOrigin(request)) return new Response('Forbidden', { status: 403 });
    if (!actor || !STAFF.includes(actor.role)) return new Response('Forbidden', { status: 403 });
  }

  await cleanupExpired();
  if (actor) await audit(actor.id, 'maintenance.cleanup', null, null);
  logEvent('maintenance.cleanup', { by: tokenOk ? 'token' : actor?.id ?? 'unknown' });

  if (tokenOk) {
    return new Response(JSON.stringify({ ok: true }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    });
  }
  return redirect('/admin?ok=maintenance', 303);
};
