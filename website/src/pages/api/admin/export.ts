import type { APIRoute } from 'astro';
import { toCsv } from '../../../lib/csv';
import { listAuditLog, listLeadsForExport } from '../../../lib/db';
import { logEvent } from '../../../lib/security';

const STAFF = ['super_admin', 'staff_admin'];

const iso = (seconds: number | null | undefined) =>
  seconds ? new Date(seconds * 1000).toISOString() : '';

export const GET: APIRoute = async ({ url, locals }) => {
  const actor = locals.user;
  if (!actor || !STAFF.includes(actor.role)) return new Response('Forbidden', { status: 403 });

  const type = url.searchParams.get('type') === 'audit' ? 'audit' : 'leads';
  let csv = '';

  if (type === 'audit') {
    const rows = await listAuditLog({
      q: url.searchParams.get('q')?.trim() || undefined,
      action: url.searchParams.get('action')?.trim() || undefined,
      days: Number(url.searchParams.get('days') || '0') || undefined,
      limit: 5000,
    });
    csv = toCsv(
      ['created_at', 'actor', 'action', 'target', 'meta'],
      rows.map((row) => [
        iso(row.created_at),
        row.actor_email ?? 'system',
        row.action,
        row.target ?? '',
        row.meta ?? '',
      ])
    );
  } else {
    const rows = await listLeadsForExport(
      {
        source: url.searchParams.get('source')?.trim() || undefined,
        productKey: url.searchParams.get('product')?.trim() || undefined,
        includeUnsubscribed: url.searchParams.get('includeUnsubscribed') === '1',
      },
      5000
    );
    csv = toCsv(
      ['email', 'source', 'product_key', 'nurture_stage', 'created_at', 'unsubscribed_at'],
      rows.map((row) => [
        row.email,
        row.source,
        row.product_key ?? '',
        row.nurture_stage ?? 0,
        iso(row.created_at),
        iso(row.unsubscribed_at),
      ])
    );
  }

  const stamp = new Date().toISOString().slice(0, 10);
  const label = type === 'audit' ? 'audit' : 'leads';
  logEvent('admin.export', { type, actor: actor.id });

  return new Response(csv, {
    status: 200,
    headers: {
      'content-type': 'text/csv; charset=utf-8',
      'content-disposition': `attachment; filename="gh1m-${label}-${stamp}.csv"`,
      'cache-control': 'no-store',
    },
  });
};
