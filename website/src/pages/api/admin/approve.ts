import type { APIRoute } from 'astro';
import {
  approveUser,
  ensureUser,
  getManualClaim,
  getProduct,
  getUserById,
  grantProduct,
  listPendingGrantsForUser,
  providerFromSource,
  setManualClaimStatus,
  suspendUser,
  trackEvent,
  upsertPendingGrant,
} from '../../../lib/db';
import { sendDeliveryEmail } from '../../../lib/email';
import { isSameOrigin, logEvent } from '../../../lib/security';

const STAFF = ['super_admin', 'staff_admin'];

export const POST: APIRoute = async ({ request, locals, redirect }) => {
  if (!isSameOrigin(request)) return new Response('Forbidden', { status: 403 });

  const actor = locals.user;
  if (!actor || !STAFF.includes(actor.role)) return new Response('Forbidden', { status: 403 });

  let data: FormData;
  try {
    data = await request.formData();
  } catch {
    return new Response('Bad Request', { status: 400 });
  }

  const userId = String(data.get('user_id') || '').trim();
  const action = String(data.get('action') || 'approve');
  const productKey = String(data.get('product_key') || '').trim();
  const claimId = String(data.get('claim_id') || '').trim();

  if (action === 'claim-approve' || action === 'claim-reject') {
    if (!claimId) return redirect('/admin?error=claim', 303);
    const claim = await getManualClaim(claimId);
    if (!claim || claim.status !== 'pending') return redirect('/admin?error=claim', 303);

    if (action === 'claim-reject') {
      await setManualClaimStatus(claim.id, 'rejected', actor.id);
      await trackEvent('claim.rejected', '/api/admin/approve', { product: claim.product_key });
      logEvent('claim.rejected', { claim: claim.id, actor: actor.id });
      return redirect('/admin?ok=claim-rejected', 303);
    }

    const product = await getProduct(claim.product_key);
    if (!product) return redirect('/admin?error=product', 303);

    const user = await ensureUser(claim.email);
    await upsertPendingGrant(user.id, claim.product_key, 'manual', claim.reference);
    await grantProduct(user.id, claim.product_key, actor.id, 'manual');
    await approveUser(user.id, actor.id);
    await setManualClaimStatus(claim.id, 'approved', actor.id);
    await sendDeliveryEmail(claim.email, { productKey: claim.product_key, provider: 'manual' });
    await trackEvent('claim.approved', '/api/admin/approve', { product: claim.product_key });
    logEvent('claim.approved', { claim: claim.id, actor: actor.id, product: claim.product_key });
    return redirect('/admin?ok=claim-approved', 303);
  }

  if (!userId) return redirect('/admin?error=missing', 303);

  if (action === 'approve') {
    const pending = await listPendingGrantsForUser(userId);
    await approveUser(userId, actor.id);
    const user = await getUserById(userId);
    for (const g of pending) {
      const provider = providerFromSource(g.source);
      await sendDeliveryEmail(user?.email ?? '', { productKey: g.product_key, provider });
    }
    logEvent('grant.approved', { actor: actor.id, user: userId, count: pending.length });
    await trackEvent('grant.approved', '/api/admin/approve', { count: pending.length });
  } else if (action === 'grant') {
    if (!productKey) return redirect('/admin?error=product', 303);
    await grantProduct(userId, productKey, actor.id, 'manual');
    await approveUser(userId, actor.id);
    const user = await getUserById(userId);
    await sendDeliveryEmail(user?.email ?? '', { productKey, provider: 'manual' });
    logEvent('grant.added', { actor: actor.id, user: userId, product: productKey });
  } else if (action === 'suspend') {
    if (actor.role !== 'super_admin') return new Response('Forbidden', { status: 403 });
    await suspendUser(userId, actor.id);
    logEvent('user.suspended', { actor: actor.id, user: userId });
  } else {
    return redirect('/admin?error=action', 303);
  }

  return redirect('/admin?ok=1', 303);
};
