import type { APIRoute } from 'astro';
import {
  claimWebhookEvent,
  config,
  finishWebhookEvent,
  releaseWebhookEvent,
} from '../../../lib/db';
import { logEvent, verifyHmacSignature } from '../../../lib/security';
import { grantFromWebhook } from '../../../lib/webhookGrant';
import { extractPayleadPurchase, looksPaid } from '../../../lib/webhooks';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

function envString(key: string): string {
  const value = (config() as unknown as Record<string, unknown>)[key];
  return typeof value === 'string' ? value.trim() : '';
}

/**
 * Paylead (or a generic payment relay) webhook.
 *
 * Contract: POST JSON with at least an email, a product hint and an order id /
 * event id. The request must be signed with HMAC-SHA256 of the raw body in
 * `x-paylead-signature` (optionally `sha256=` prefixed).
 *
 * If Paylead does not support signed webhooks on your plan, leave
 * PAYLEAD_WEBHOOK_SECRET unset: this endpoint returns 503 and the admin
 * approval flow keeps working exactly as before.
 */
export const POST: APIRoute = async ({ request }) => {
  const secret = envString('PAYLEAD_WEBHOOK_SECRET');
  if (!secret) return json({ ok: false, error: 'not_configured' }, 503);

  const rawBody = await request.text();
  const signature =
    request.headers.get('x-paylead-signature') ??
    request.headers.get('x-webhook-signature') ??
    request.headers.get('x-signature');

  if (!(await verifyHmacSignature(secret, rawBody, signature))) {
    logEvent('webhook.paylead.bad_signature');
    return json({ ok: false, error: 'bad_signature' }, 401);
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return json({ ok: false, error: 'bad_json' }, 400);
  }

  const purchase = extractPayleadPurchase(payload);
  if (!purchase) return json({ ok: false, error: 'bad_payload' }, 400);

  const firstDelivery = await claimWebhookEvent(purchase.eventId, 'paylead', purchase.eventType);
  if (!firstDelivery) return json({ ok: true, duplicate: true });

  try {
    if (!looksPaid(purchase.eventType, purchase.status)) {
      await finishWebhookEvent(purchase.eventId, 'ignored', `event:${purchase.eventType}`);
      return json({ ok: true, ignored: true });
    }
    if (!purchase.email) {
      await finishWebhookEvent(purchase.eventId, 'ignored', 'no_email');
      return json({ ok: true, ignored: true, reason: 'no_email' });
    }

    const result = await grantFromWebhook(purchase, 'paylead');
    if (!result.ok) {
      await finishWebhookEvent(purchase.eventId, 'ignored', result.reason ?? 'unmatched');
      return json({ ok: true, ignored: true, reason: result.reason });
    }

    await finishWebhookEvent(purchase.eventId, 'processed', result.productKey ?? null);
    return json({ ok: true, product: result.productKey });
  } catch (err) {
    await releaseWebhookEvent(purchase.eventId);
    logEvent('webhook.paylead.error', {
      error: err instanceof Error ? err.message : 'unknown',
      event: purchase.eventId,
    });
    return json({ ok: false, error: 'processing_failed' }, 500);
  }
};
