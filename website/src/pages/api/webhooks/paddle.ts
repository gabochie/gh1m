import type { APIRoute } from 'astro';
import {
  claimWebhookEvent,
  config,
  finishWebhookEvent,
  releaseWebhookEvent,
} from '../../../lib/db';
import { logEvent, verifyPaddleSignature } from '../../../lib/security';
import { grantFromWebhook } from '../../../lib/webhookGrant';
import { extractPaddlePurchase, isPaddleGrantEvent } from '../../../lib/webhooks';

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

function envString(key: string): string {
  const value = (config() as unknown as Record<string, unknown>)[key];
  return typeof value === 'string' ? value.trim() : '';
}

/** Ask the Paddle API for the buyer email when the notification has only a customer id. */
async function paddleCustomerEmail(customerId: string): Promise<string | null> {
  const apiKey = envString('PADDLE_API_KEY');
  if (!apiKey) return null;
  try {
    const res = await fetch(`https://api.paddle.com/customers/${encodeURIComponent(customerId)}`, {
      headers: { authorization: `Bearer ${apiKey}`, accept: 'application/json' },
    });
    if (!res.ok) {
      logEvent('webhook.paddle.customer_lookup_failed', { status: res.status });
      return null;
    }
    const body = (await res.json()) as { data?: { email?: string } };
    return body.data?.email?.trim().toLowerCase() || null;
  } catch (err) {
    logEvent('webhook.paddle.customer_lookup_error', {
      error: err instanceof Error ? err.message : 'unknown',
    });
    return null;
  }
}

export const POST: APIRoute = async ({ request }) => {
  const secret = envString('PADDLE_WEBHOOK_SECRET');
  if (!secret) return json({ ok: false, error: 'not_configured' }, 503);

  const rawBody = await request.text();
  const signature = request.headers.get('paddle-signature');
  if (!(await verifyPaddleSignature(rawBody, signature, secret))) {
    logEvent('webhook.paddle.bad_signature');
    return json({ ok: false, error: 'bad_signature' }, 401);
  }

  let payload: unknown;
  try {
    payload = JSON.parse(rawBody);
  } catch {
    return json({ ok: false, error: 'bad_json' }, 400);
  }

  const purchase = extractPaddlePurchase(payload);
  if (!purchase) return json({ ok: false, error: 'bad_payload' }, 400);

  const firstDelivery = await claimWebhookEvent(purchase.eventId, 'paddle', purchase.eventType);
  if (!firstDelivery) return json({ ok: true, duplicate: true });

  try {
    if (!isPaddleGrantEvent(purchase)) {
      await finishWebhookEvent(purchase.eventId, 'ignored', `event:${purchase.eventType}`);
      return json({ ok: true, ignored: true });
    }

    const email = purchase.email ?? (purchase.customerId ? await paddleCustomerEmail(purchase.customerId) : null);
    if (!email) {
      await finishWebhookEvent(purchase.eventId, 'ignored', 'no_email');
      return json({ ok: true, ignored: true, reason: 'no_email' });
    }

    const result = await grantFromWebhook({ ...purchase, email }, 'paddle');
    if (!result.ok) {
      await finishWebhookEvent(purchase.eventId, 'ignored', result.reason ?? 'unmatched');
      return json({ ok: true, ignored: true, reason: result.reason });
    }

    await finishWebhookEvent(purchase.eventId, 'processed', result.productKey ?? null);
    return json({ ok: true, product: result.productKey });
  } catch (err) {
    // Release the reservation so Paddle's retry can process it again.
    await releaseWebhookEvent(purchase.eventId);
    logEvent('webhook.paddle.error', {
      error: err instanceof Error ? err.message : 'unknown',
      event: purchase.eventId,
    });
    return json({ ok: false, error: 'processing_failed' }, 500);
  }
};
