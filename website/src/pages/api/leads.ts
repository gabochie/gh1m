import type { APIRoute } from 'astro';
import { saveLead, trackEvent } from '../../lib/db';
import { sendLeadEmail } from '../../lib/email';
import { normalizeEmail } from '../../lib/auth';
import { clientIp, isSameOrigin, logEvent, rateLimit } from '../../lib/security';
import { verifyTurnstile } from '../../lib/turnstile';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

export const POST: APIRoute = async ({ request }) => {
  if (!isSameOrigin(request)) return json({ ok: false, error: 'forbidden' }, 403);

  let data: FormData;
  try {
    data = await request.formData();
  } catch {
    return json({ ok: false, error: 'bad_request' }, 400);
  }

  const email = normalizeEmail(data.get('email'));
  const source = String(data.get('source') || 'website').trim() || 'website';
  const productKey = String(data.get('product') || '').trim() || null;

  if (!email) return json({ ok: false, error: 'missing_email' }, 400);

  const ip = clientIp(request);
  const ipLimit = await rateLimit('leads:ip', ip, 20, 60 * 60);
  const emailLimit = await rateLimit('leads:email', email, 5, 60 * 60);
  if (!ipLimit.allowed || !emailLimit.allowed) {
    logEvent('leads.rate_limited', { ip });
    return json({ ok: false, error: 'rate_limited' }, 429);
  }

  if (!(await verifyTurnstile(request, data.get('cf-turnstile-response')))) {
    return json({ ok: false, error: 'turnstile' }, 400);
  }

  try {
    const lead = await saveLead(email, source, productKey);
    // Only send the welcome email the first time; repeat opt-ins stay idempotent.
    let emailResult: { ok: boolean; dev?: boolean; error?: string } | null = null;
    if (lead.is_new) {
      emailResult = await sendLeadEmail(email, { productKey: lead.product_key });
      logEvent('leads.welcome_sent', { ok: emailResult.ok, dev: !!emailResult.dev, error: emailResult.error ?? null });
    }
    await trackEvent(lead.is_new ? 'lead.created' : 'lead.repeated', '/api/leads', { source });
    return json({ ok: true, id: lead.id, new: !!lead.is_new });
  } catch (err) {
    logEvent('leads.save_error', { error: err instanceof Error ? err.message : 'unknown' });
    return json({ ok: false, error: 'save_failed' }, 500);
  }
};
