import type { APIRoute } from 'astro';
import { approveUser, grantProduct, getUserById, listPendingGrantsForUser, suspendUser } from '../../../lib/db';
import { sendDeliveryEmail } from '../../../lib/email';

const STAFF = ['super_admin', 'staff_admin'];

export const POST: APIRoute = async ({ request, locals, redirect }) => {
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

  if (!userId) return redirect('/admin?error=missing', 303);

  if (action === 'approve') {
    const pending = await listPendingGrantsForUser(userId);
    await approveUser(userId, actor.id);
    const user = await getUserById(userId);
    for (const g of pending) {
      const provider = g.source === 'paddle' ? 'paddle' : g.source === 'code' ? 'manual' : 'paylead';
      await sendDeliveryEmail(user?.email ?? '', { productKey: g.product_key, provider });
    }
  } else if (action === 'grant') {
    if (!productKey) return redirect('/admin?error=product', 303);
    await grantProduct(userId, productKey, actor.id);
    await approveUser(userId, actor.id);
    const user = await getUserById(userId);
    await sendDeliveryEmail(user?.email ?? '', { productKey, provider: 'manual' });
  } else if (action === 'suspend') {
    if (actor.role !== 'super_admin') return new Response('Forbidden', { status: 403 });
    await suspendUser(userId, actor.id);
  } else {
    return redirect('/admin?error=action', 303);
  }

  return redirect('/admin?ok=1', 303);
};
