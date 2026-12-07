import type { APIRoute } from 'astro';
import { saveLead } from '../../lib/db';
import { sendLeadEmail } from '../../lib/email';
import { normalizeEmail } from '../../lib/auth';

export const POST: APIRoute = async ({ request }) => {
  let data: FormData;
  try {
    data = await request.formData();
  } catch {
    return new Response(JSON.stringify({ ok: false, error: 'bad_request' }), { status: 400, headers: { 'content-type': 'application/json' } });
  }

  const email = normalizeEmail(data.get('email'));
  const source = String(data.get('source') || 'website').trim() || 'website';
  const productKey = String(data.get('product') || '').trim() || null;

  if (!email) {
    return new Response(JSON.stringify({ ok: false, error: 'missing_email' }), { status: 400, headers: { 'content-type': 'application/json' } });
  }

  try {
    const lead = await saveLead(email, source, productKey);
    await sendLeadEmail(email, { productKey: lead.product_key });
    return new Response(JSON.stringify({ ok: true, id: lead.id }), { status: 200, headers: { 'content-type': 'application/json' } });
  } catch (err) {
    return new Response(JSON.stringify({ ok: false, error: 'save_failed' }), { status: 500, headers: { 'content-type': 'application/json' } });
  }
};
