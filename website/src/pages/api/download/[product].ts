import type { APIRoute } from 'astro';
import { files, getProduct, hasGrant } from '../../../lib/db';

const STAFF = ['super_admin', 'staff_admin'];

export const GET: APIRoute = async ({ params, locals }) => {
  const user = locals.user;
  if (!user) return new Response('Unauthorized', { status: 401 });

  const key = params.product;
  if (!key) return new Response('Not found', { status: 404 });

  const product = await getProduct(key);
  if (!product || !product.r2_key) return new Response('File not available', { status: 404 });

  const isStaff = STAFF.includes(user.role);
  if (!isStaff) {
    if (user.status !== 'active') return new Response('Pending approval', { status: 403 });
    if (!(await hasGrant(user.id, product.key))) return new Response('Not entitled', { status: 403 });
  }

  const object = await files().get(product.r2_key);
  if (!object) return new Response('File missing', { status: 404 });

  const headers = new Headers();
  object.writeHttpMetadata(headers);
  headers.set('etag', object.httpEtag);
  headers.set('cache-control', 'private, no-store');
  headers.set('content-type', 'application/pdf');
  headers.set('content-disposition', `attachment; filename="${product.key}.pdf"`);

  return new Response(object.body, { headers });
};
