import type { APIRoute } from 'astro';
import { normalizeEmail } from '../../lib/auth';
import {
  createManualClaim,
  ensureUser,
  getProduct,
  trackEvent,
  upsertPendingGrant,
} from '../../lib/db';
import { sendClaimReceivedEmail, sendOwnerClaimEmail } from '../../lib/email';
import { clientIp, isSameOrigin, logEvent, rateLimit } from '../../lib/security';
import { verifyTurnstile } from '../../lib/turnstile';

function back(productKey: string, error: string): string {
  const key = encodeURIComponent(productKey || '');
  return `/products/${key}?claim_error=${encodeURIComponent(error)}#manual`;
}

export const POST: APIRoute = async ({ request, redirect }) => {
  if (!isSameOrigin(request)) return new Response('Forbidden', { status: 403 });

  let data: FormData;
  try {
    data = await request.formData();
  } catch {
    return new Response('Bad request', { status: 400 });
  }

  const email = normalizeEmail(data.get('email'));
  const productKey = String(data.get('product') || '').trim();
  const reference = String(data.get('reference') || '').trim();
  const note = String(data.get('note') || '').trim();
  const amountRaw = String(data.get('amount') || '').trim();
  const amount = amountRaw ? Math.round(Number(amountRaw)) : null;

  if (!email) return redirect(back(productKey, 'email'), 303);
  if (!productKey) return redirect('/products?claim_error=product', 303);
  if (!reference) return redirect(back(productKey, 'reference'), 303);
  if (amount !== null && (!Number.isFinite(amount) || amount <= 0)) {
    return redirect(back(productKey, 'amount'), 303);
  }

  const product = await getProduct(productKey);
  if (!product || !product.visible) return redirect('/products?claim_error=product', 303);

  const ip = clientIp(request);
  const ipLimit = await rateLimit('claim:ip', ip, 10, 60 * 60);
  const emailLimit = await rateLimit('claim:email', email, 3, 60 * 60);
  if (!ipLimit.allowed || !emailLimit.allowed) {
    logEvent('claim.rate_limited', { ip });
    return redirect(back(productKey, 'rate'), 303);
  }

  if (!(await verifyTurnstile(request, data.get('cf-turnstile-response')))) {
    return redirect(back(productKey, 'turnstile'), 303);
  }

  try {
    const user = await ensureUser(email);
    await upsertPendingGrant(user.id, productKey, 'manual', reference);
    await createManualClaim({ email, productKey, reference, amountGhs: amount, note: note || null });

    await Promise.allSettled([
      sendClaimReceivedEmail(email, { productTitle: product.title, reference }),
      sendOwnerClaimEmail({
        buyerEmail: email,
        productTitle: product.title,
        productKey,
        reference,
        amountGhs: amount,
        note: note || null,
      }),
    ]);

    logEvent('claim.created', { product: productKey, hasReference: true, amount });
    await trackEvent('claim.requested', '/api/manual-claim', { product: productKey });
    return redirect(`/products/${productKey}?claim=received#manual`, 303);
  } catch (err) {
    logEvent('claim.create_error', { error: err instanceof Error ? err.message : 'unknown' });
    return redirect(back(productKey, 'save'), 303);
  }
};
