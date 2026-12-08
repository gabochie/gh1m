import { env } from 'cloudflare:workers';

export type Role = 'super_admin' | 'staff_admin' | 'member';
export type UserStatus = 'pending' | 'active' | 'suspended';
export type GrantStatus = 'pending' | 'active' | 'revoked';
export type GrantSource = 'manual' | 'paylead' | 'paddle' | 'code';
export type PurchaseProvider = 'paylead' | 'paddle' | 'manual';

export interface UserRow {
  id: string;
  email: string;
  name: string | null;
  role: Role;
  status: UserStatus;
  is_affiliate: number;
  created_at: number;
  last_login_at: number | null;
}

export interface ProductRow {
  id: string;
  key: string;
  title: string;
  blurb: string | null;
  price_ghs: number | null;
  paylead_url: string | null;
  paddle_url: string | null;
  /** Paddle Billing price id (`pri_...`), used to auto-match webhooks. */
  paddle_price_id: string | null;
  cover_url: string | null;
  r2_key: string | null;
  visible: number;
  position: number;
}

export interface PendingGrantRow {
  user_id: string;
  email: string;
  user_status: string;
  product_key: string;
  product_title: string;
  order_ref: string | null;
  source: string;
  granted_at: number;
}

function cfEnv(): Env {
  return env as unknown as Env;
}

export function db(): D1Database {
  return cfEnv().DB;
}

export function files(): R2Bucket {
  return cfEnv().FILES;
}

export function config() {
  return cfEnv();
}

export function now(): number {
  return Math.floor(Date.now() / 1000);
}

export function newId(prefix: string): string {
  return `${prefix}_${crypto.randomUUID().replace(/-/g, '').slice(0, 20)}`;
}

export function isPlaceholder(url: string | null | undefined): boolean {
  return !url || url.startsWith('[') || url.includes('PAYLEAD_') || url.includes('PADDLE_') || url.includes('PLACEHOLDER') || url.includes('REPLACE_ME');
}

/** Normalise a grant source to the provider used by delivery emails. */
export function providerFromSource(source: string | null | undefined): PurchaseProvider {
  if (source === 'paddle') return 'paddle';
  if (source === 'manual' || source === 'code') return 'manual';
  return 'paylead';
}

/* ---------------- commerce: buy options + settings ---------------- */

export type BuyProvider = 'paylead' | 'paddle';

export interface BuyOption {
  provider: BuyProvider;
  label: string;
  url: string;
}

/** Buy options for a product: Paylead first (if linked), then Paddle (if linked). */
export function listBuyOptions(product: ProductRow): BuyOption[] {
  const opts: BuyOption[] = [];
  if (!isPlaceholder(product.paylead_url)) {
    opts.push({ provider: 'paylead', label: 'Buy securely on Paylead', url: product.paylead_url! });
  }
  if (!isPlaceholder(product.paddle_url)) {
    opts.push({ provider: 'paddle', label: 'Buy securely on Paddle', url: product.paddle_url! });
  }
  return opts;
}

/** Simple key/value settings reader (e.g. manual_payment_info). */
export async function getSetting(key: string): Promise<string | null> {
  const row = await db().prepare('SELECT value FROM settings WHERE key = ?').bind(key).first<{ value: string | null }>();
  return row?.value ?? null;
}

/* ---------------- users ---------------- */

export async function getUserByEmail(email: string): Promise<UserRow | null> {
  return db().prepare('SELECT * FROM users WHERE email = ?').bind(email).first<UserRow>();
}

export async function getUserById(id: string): Promise<UserRow | null> {
  return db().prepare('SELECT * FROM users WHERE id = ?').bind(id).first<UserRow>();
}

export async function createUser(email: string, status: UserStatus = 'pending'): Promise<UserRow> {
  const id = newId('usr');
  await db()
    .prepare('INSERT INTO users (id, email, status) VALUES (?, ?, ?)')
    .bind(id, email, status)
    .run();
  const user = await getUserById(id);
  if (!user) throw new Error('User insert failed');
  return user;
}

export async function ensureUser(email: string): Promise<UserRow> {
  const existing = await getUserByEmail(email);
  if (existing) return existing;
  return createUser(email, 'pending');
}

export async function touchLogin(userId: string): Promise<void> {
  await db().prepare('UPDATE users SET last_login_at = ? WHERE id = ?').bind(now(), userId).run();
}

export async function promoteOwnerIfNeeded(user: UserRow): Promise<UserRow> {
  const owners = (config().OWNER_EMAILS || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  if (owners.includes(user.email) && (user.role !== 'super_admin' || user.status !== 'active')) {
    await db()
      .prepare("UPDATE users SET role = 'super_admin', status = 'active' WHERE id = ?")
      .bind(user.id)
      .run();
    return (await getUserById(user.id)) ?? user;
  }
  return user;
}

export async function listMembers(): Promise<UserRow[]> {
  const r = await db()
    .prepare('SELECT id, email, name, role, status, is_affiliate, created_at, last_login_at FROM users ORDER BY created_at DESC')
    .all<UserRow>();
  return r.results ?? [];
}

export async function listPendingGrants(): Promise<PendingGrantRow[]> {
  const r = await db()
    .prepare(
      `SELECT g.user_id, u.email, u.status AS user_status, g.product_key,
              p.title AS product_title, g.order_ref, g.source, g.granted_at
       FROM access_grants g
       JOIN users u ON u.id = g.user_id
       LEFT JOIN products p ON p.key = g.product_key
       WHERE g.status = 'pending'
       ORDER BY g.granted_at ASC`
    )
    .all<PendingGrantRow>();
  return r.results ?? [];
}

export async function listPendingGrantsForUser(userId: string): Promise<PendingGrantRow[]> {
  const r = await db()
    .prepare(
      `SELECT g.user_id, u.email, u.status AS user_status, g.product_key,
              p.title AS product_title, g.order_ref, g.source, g.granted_at
       FROM access_grants g
       JOIN users u ON u.id = g.user_id
       LEFT JOIN products p ON p.key = g.product_key
       WHERE g.user_id = ? AND g.status = 'pending'
       ORDER BY g.granted_at ASC`
    )
    .bind(userId)
    .all<PendingGrantRow>();
  return r.results ?? [];
}

export async function approveUser(userId: string, actorId: string): Promise<void> {
  await db().prepare("UPDATE users SET status = 'active' WHERE id = ? AND status != 'suspended'").bind(userId).run();
  await db()
    .prepare("UPDATE access_grants SET status = 'active', granted_by = ? WHERE user_id = ? AND status = 'pending'")
    .bind(actorId, userId)
    .run();
  // A generic approval also clears any open manual-payment claims for this buyer.
  await db()
    .prepare(
      `UPDATE manual_claims SET status = 'approved'
       WHERE status = 'pending'
         AND email = (SELECT email FROM users WHERE id = ?)`
    )
    .bind(userId)
    .run();
  await audit(actorId, 'user.approve', userId, null);
}

export async function suspendUser(userId: string, actorId: string): Promise<void> {
  await db().prepare("UPDATE users SET status = 'suspended' WHERE id = ?").bind(userId).run();
  await db().prepare('DELETE FROM sessions WHERE user_id = ?').bind(userId).run();
  await db().prepare("UPDATE access_grants SET status = 'revoked' WHERE user_id = ?").bind(userId).run();
  await audit(actorId, 'user.suspend', userId, null);
}

export async function grantProduct(
  userId: string,
  productKey: string,
  actorId: string,
  source: GrantSource = 'manual'
): Promise<void> {
  await db()
    .prepare(
      `INSERT INTO access_grants (id, user_id, product_key, source, status, granted_by)
       VALUES (?, ?, ?, ?, 'active', ?)
       ON CONFLICT(user_id, product_key)
       DO UPDATE SET status = 'active', granted_by = ?, source = ?`
    )
    .bind(newId('grt'), userId, productKey, source, actorId, actorId, source)
    .run();
  await audit(actorId, 'grant.add', `${userId}:${productKey}`, source);
}

/* ---------------- products ---------------- */

export async function listProducts(onlyVisible = true): Promise<ProductRow[]> {
  const sql = onlyVisible
    ? 'SELECT * FROM products WHERE visible = 1 ORDER BY position ASC, title ASC'
    : 'SELECT * FROM products ORDER BY position ASC, title ASC';
  const r = await db().prepare(sql).all<ProductRow>();
  return r.results ?? [];
}

export async function getProduct(key: string): Promise<ProductRow | null> {
  return db().prepare('SELECT * FROM products WHERE key = ?').bind(key).first<ProductRow>();
}

/** Auto-match a Paddle Billing webhook to a product by price id. */
export async function getProductByPaddlePrice(priceId: string): Promise<ProductRow | null> {
  if (!priceId) return null;
  return db()
    .prepare('SELECT * FROM products WHERE paddle_price_id = ?')
    .bind(priceId)
    .first<ProductRow>();
}

/* ---------------- posts (blog) ---------------- */

export interface PostRow {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  body: string;
  pub_date: number;
  created_at: number;
}

export async function listPosts(): Promise<PostRow[]> {
  const r = await db().prepare('SELECT * FROM posts ORDER BY pub_date DESC').all<PostRow>();
  return r.results ?? [];
}

export async function getPost(slug: string): Promise<PostRow | null> {
  return db().prepare('SELECT * FROM posts WHERE slug = ?').bind(slug).first<PostRow>();
}

/* ---------------- leads ---------------- */

export interface LeadRow {
  id: string;
  email: string;
  source: string;
  product_key: string | null;
  created_at: number;
  /** 0 = welcome sent, 1 = day-2 sent, 2 = day-7 sent. */
  nurture_stage?: number;
  last_nurtured_at?: number | null;
  unsubscribed_at?: number | null;
  /** True when this call created the lead (used to avoid duplicate welcome emails). */
  is_new?: boolean;
}

export async function saveLead(email: string, source = 'website', productKey: string | null = null): Promise<LeadRow> {
  const existing = await getLeadByEmail(email);
  const id = existing?.id ?? newId('lead');
  await db()
    .prepare(
      `INSERT INTO leads (id, email, source, product_key, created_at) VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(email) DO UPDATE SET
         source = excluded.source,
         product_key = COALESCE(excluded.product_key, leads.product_key)`
    )
    .bind(id, email, source, productKey, now())
    .run();
  const row = await getLeadByEmail(email);
  return {
    ...(row ?? { id, email, source, product_key: productKey, created_at: now() }),
    is_new: !existing,
  };
}

export async function getLeadByEmail(email: string): Promise<LeadRow | null> {
  return db().prepare('SELECT * FROM leads WHERE email = ?').bind(email).first<LeadRow>();
}

/** Leads whose nurture email is due (old enough, not unsubscribed, not yet sent). */
export async function listLeadsDueForNurture(
  stage: number,
  dueBefore: number,
  limit = 50
): Promise<LeadRow[]> {
  const r = await db()
    .prepare(
      `SELECT * FROM leads
       WHERE unsubscribed_at IS NULL AND nurture_stage = ?
         AND (CASE WHEN ? = 0 THEN created_at ELSE COALESCE(last_nurtured_at, created_at) END) <= ?
       ORDER BY created_at ASC LIMIT ?`
    )
    .bind(stage, stage, dueBefore, limit)
    .all<LeadRow>();
  return r.results ?? [];
}

export async function markLeadNurtured(id: string, stage: number): Promise<void> {
  await db()
    .prepare('UPDATE leads SET nurture_stage = ?, last_nurtured_at = ? WHERE id = ?')
    .bind(stage, now(), id)
    .run();
}

export async function unsubscribeLead(email: string): Promise<void> {
  await db()
    .prepare('UPDATE leads SET unsubscribed_at = ? WHERE email = ? AND unsubscribed_at IS NULL')
    .bind(now(), email)
    .run();
}

export interface LeadSegmentRow {
  source: string;
  total: number;
  unsubscribed: number;
}

export async function listLeadSegments(): Promise<LeadSegmentRow[]> {
  const r = await db()
    .prepare(
      `SELECT source,
              COUNT(*) AS total,
              SUM(CASE WHEN unsubscribed_at IS NOT NULL THEN 1 ELSE 0 END) AS unsubscribed
       FROM leads GROUP BY source ORDER BY total DESC`
    )
    .all<LeadSegmentRow>();
  return r.results ?? [];
}

export async function listNurtureSummary(): Promise<Array<{ stage: number; count: number }>> {
  const r = await db()
    .prepare(
      `SELECT nurture_stage AS stage, COUNT(*) AS count
       FROM leads WHERE unsubscribed_at IS NULL GROUP BY nurture_stage ORDER BY nurture_stage ASC`
    )
    .all<{ stage: number; count: number }>();
  return r.results ?? [];
}

export async function countNewLeads(since: number): Promise<number> {
  const row = await db()
    .prepare('SELECT COUNT(*) AS count FROM leads WHERE created_at >= ?')
    .bind(since)
    .first<{ count: number }>();
  return row?.count ?? 0;
}

export interface LeadExportFilter {
  source?: string;
  productKey?: string;
  includeUnsubscribed?: boolean;
}

/** Exportable lead list (CSV / segment hand-off to Brevo). */
export async function listLeadsForExport(filter: LeadExportFilter = {}, limit = 5000): Promise<LeadRow[]> {
  const where: string[] = [];
  const args: unknown[] = [];
  if (filter.source) {
    where.push('source = ?');
    args.push(filter.source);
  }
  if (filter.productKey) {
    where.push('product_key = ?');
    args.push(filter.productKey);
  }
  if (!filter.includeUnsubscribed) where.push('unsubscribed_at IS NULL');
  const sql = `SELECT * FROM leads ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
               ORDER BY created_at DESC LIMIT ?`;
  args.push(limit);
  const r = await db().prepare(sql).bind(...args).all<LeadRow>();
  return r.results ?? [];
}

/* ---------------- grants ---------------- */

export type GrantedProduct = ProductRow & { grant_status: GrantStatus };

export async function listGrantedProducts(userId: string): Promise<GrantedProduct[]> {
  const r = await db()
    .prepare(
      `SELECT p.*, g.status AS grant_status
       FROM access_grants g
       JOIN products p ON p.key = g.product_key
       WHERE g.user_id = ?
       ORDER BY p.position ASC`
    )
    .bind(userId)
    .all<GrantedProduct>();
  return r.results ?? [];
}

export async function hasGrant(userId: string, productKey: string): Promise<boolean> {
  const row = await db()
    .prepare("SELECT 1 AS ok FROM access_grants WHERE user_id = ? AND product_key = ? AND status = 'active'")
    .bind(userId, productKey)
    .first<{ ok: number }>();
  return !!row;
}

/** True when this email already has active access — used to stop nurture upsells. */
export async function hasAnyActiveGrant(email: string): Promise<boolean> {
  const row = await db()
    .prepare(
      `SELECT 1 AS ok FROM access_grants g
       JOIN users u ON u.id = g.user_id
       WHERE u.email = ? AND g.status = 'active' LIMIT 1`
    )
    .bind(email)
    .first<{ ok: number }>();
  return !!row;
}

export async function upsertPendingGrant(
  userId: string,
  productKey: string,
  source: GrantSource = 'paylead',
  orderRef: string | null = null
): Promise<void> {
  await db()
    .prepare(
      `INSERT INTO access_grants (id, user_id, product_key, source, order_ref, status)
       VALUES (?, ?, ?, ?, ?, 'pending')
       ON CONFLICT(user_id, product_key)
       DO UPDATE SET
         status = CASE WHEN access_grants.status = 'active' THEN 'active' ELSE 'pending' END,
         source = CASE WHEN access_grants.status = 'active' THEN access_grants.source ELSE excluded.source END,
         order_ref = COALESCE(excluded.order_ref, access_grants.order_ref)`
    )
    .bind(newId('grt'), userId, productKey, source, orderRef)
    .run();
}

/* ---------------- manual payment claims ---------------- */

export interface ManualClaimRow {
  id: string;
  email: string;
  product_key: string;
  product_title?: string | null;
  reference: string | null;
  amount_ghs: number | null;
  note: string | null;
  status: 'pending' | 'approved' | 'rejected';
  created_at: number;
}

export interface NewManualClaim {
  email: string;
  productKey: string;
  reference?: string | null;
  amountGhs?: number | null;
  note?: string | null;
}

export async function createManualClaim(input: NewManualClaim): Promise<string> {
  const id = newId('clm');
  await db()
    .prepare(
      `INSERT INTO manual_claims (id, email, product_key, reference, amount_ghs, note)
       VALUES (?, ?, ?, ?, ?, ?)`
    )
    .bind(
      id,
      input.email,
      input.productKey,
      input.reference?.trim() || null,
      input.amountGhs ?? null,
      input.note?.trim() || null
    )
    .run();
  await audit(null, 'claim.create', `${input.email}:${input.productKey}`, input.reference ?? null);
  return id;
}

export async function listManualClaims(
  status: 'pending' | 'approved' | 'rejected' | 'all' = 'pending'
): Promise<ManualClaimRow[]> {
  const sql =
    status === 'all'
      ? `SELECT c.*, p.title AS product_title FROM manual_claims c
         LEFT JOIN products p ON p.key = c.product_key
         ORDER BY c.created_at DESC`
      : `SELECT c.*, p.title AS product_title FROM manual_claims c
         LEFT JOIN products p ON p.key = c.product_key
         WHERE c.status = ? ORDER BY c.created_at DESC`;
  const stmt = db().prepare(sql);
  const r = status === 'all' ? await stmt.all<ManualClaimRow>() : await stmt.bind(status).all<ManualClaimRow>();
  return r.results ?? [];
}

export async function getManualClaim(id: string): Promise<ManualClaimRow | null> {
  return db()
    .prepare(
      `SELECT c.*, p.title AS product_title FROM manual_claims c
       LEFT JOIN products p ON p.key = c.product_key
       WHERE c.id = ?`
    )
    .bind(id)
    .first<ManualClaimRow>();
}

export async function setManualClaimStatus(
  id: string,
  status: 'approved' | 'rejected',
  actorId: string
): Promise<void> {
  await db().prepare('UPDATE manual_claims SET status = ? WHERE id = ?').bind(status, id).run();
  await audit(actorId, `claim.${status}`, id, null);
}

/* ---------------- maintenance ---------------- */

/** Delete expired sessions, login tokens and rate-limit windows. */
export async function cleanupExpired(): Promise<void> {
  const t = now();
  await db().prepare('DELETE FROM sessions WHERE expires_at < ?').bind(t).run();
  await db().prepare('DELETE FROM login_tokens WHERE expires_at < ?').bind(t).run();
  await db().prepare('DELETE FROM rate_limits WHERE expires_at < ?').bind(t).run();
}

/* ---------------- content ---------------- */

export interface LessonRow {
  id: string;
  module_id: string;
  title: string;
  position: number;
  video_url: string | null;
  body_md: string | null;
  r2_key: string | null;
}

export interface ModuleRow {
  id: string;
  title: string;
  summary: string | null;
  position: number;
  lessons: LessonRow[];
}

export async function listModulesWithLessons(): Promise<ModuleRow[]> {
  const modules = (await db().prepare('SELECT * FROM modules WHERE visible = 1 ORDER BY position ASC').all<Omit<ModuleRow, 'lessons'>>()).results ?? [];
  const lessons = (await db().prepare('SELECT * FROM lessons WHERE visible = 1 ORDER BY position ASC').all<LessonRow>()).results ?? [];
  return modules.map((m) => ({ ...m, lessons: lessons.filter((l) => l.module_id === m.id) }));
}

export interface ScheduleRow {
  id: string;
  title: string;
  starts_at: number | null;
  ends_at: number | null;
  location: string | null;
  join_url: string | null;
  notes: string | null;
}

export async function listSchedule(): Promise<ScheduleRow[]> {
  const r = await db().prepare('SELECT * FROM schedule WHERE visible = 1 ORDER BY starts_at ASC').all<ScheduleRow>();
  return r.results ?? [];
}

export interface ResourceRow {
  id: string;
  title: string;
  category: string | null;
  url: string | null;
  r2_key: string | null;
}

export async function listResources(category?: string): Promise<ResourceRow[]> {
  const r = category
    ? await db().prepare('SELECT * FROM resources WHERE visible = 1 AND category = ? ORDER BY position ASC').bind(category).all<ResourceRow>()
    : await db().prepare('SELECT * FROM resources WHERE visible = 1 ORDER BY position ASC').all<ResourceRow>();
  return r.results ?? [];
}

/* ---------------- audit ---------------- */

export async function audit(actorId: string | null, action: string, target: string | null, meta: string | null): Promise<void> {
  await db()
    .prepare('INSERT INTO audit_log (id, actor_id, action, target, meta) VALUES (?, ?, ?, ?, ?)')
    .bind(newId('log'), actorId, action, target, meta)
    .run();
}

export interface AuditLogRow {
  id: string;
  actor_id: string | null;
  actor_email: string | null;
  action: string;
  target: string | null;
  meta: string | null;
  created_at: number;
}

export interface AuditFilter {
  q?: string;
  action?: string;
  days?: number;
  limit?: number;
}

/** Admin audit view: filtered, newest first. */
export async function listAuditLog(filter: AuditFilter = {}): Promise<AuditLogRow[]> {
  const where: string[] = [];
  const args: unknown[] = [];

  if (filter.q) {
    where.push('(a.action LIKE ? OR a.target LIKE ? OR a.meta LIKE ? OR u.email LIKE ?)');
    const like = `%${filter.q}%`;
    args.push(like, like, like, like);
  }
  if (filter.action) {
    where.push('a.action = ?');
    args.push(filter.action);
  }
  if (filter.days && filter.days > 0) {
    where.push('a.created_at >= ?');
    args.push(now() - filter.days * 86400);
  }

  const limit = Math.min(Math.max(filter.limit ?? 200, 1), 5000);
  args.push(limit);

  const r = await db()
    .prepare(
      `SELECT a.*, u.email AS actor_email
       FROM audit_log a LEFT JOIN users u ON u.id = a.actor_id
       ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
       ORDER BY a.created_at DESC LIMIT ?`
    )
    .bind(...args)
    .all<AuditLogRow>();
  return r.results ?? [];
}

export async function listAuditActions(): Promise<string[]> {
  const r = await db().prepare('SELECT DISTINCT action FROM audit_log ORDER BY action ASC').all<{ action: string }>();
  return (r.results ?? []).map((row) => row.action);
}

/* ---------------- webhooks ---------------- */

/**
 * Reserve a provider event id. Returns false when it was already processed,
 * which makes webhook retries safe.
 */
export async function claimWebhookEvent(id: string, provider: string, eventType: string): Promise<boolean> {
  const res = await db()
    .prepare('INSERT OR IGNORE INTO webhook_events (id, provider, event_type) VALUES (?, ?, ?)')
    .bind(id, provider, eventType)
    .run();
  return (res.meta?.changes ?? 0) > 0;
}

export async function finishWebhookEvent(id: string, status: string, message: string | null = null): Promise<void> {
  await db()
    .prepare('UPDATE webhook_events SET status = ?, message = ? WHERE id = ?')
    .bind(status, message, id)
    .run();
}

/** Drop a reservation so a failed event can be retried by the provider. */
export async function releaseWebhookEvent(id: string): Promise<void> {
  await db().prepare('DELETE FROM webhook_events WHERE id = ?').bind(id).run();
}

export interface WebhookEventRow {
  id: string;
  provider: string;
  event_type: string;
  status: string;
  message: string | null;
  created_at: number;
}

export async function listRecentWebhookEvents(limit = 20): Promise<WebhookEventRow[]> {
  const r = await db()
    .prepare(
      `SELECT id, provider, event_type, status, message, created_at
       FROM webhook_events ORDER BY created_at DESC LIMIT ?`
    )
    .bind(limit)
    .all<WebhookEventRow>();
  return r.results ?? [];
}

/* ---------------- first-party events ---------------- */

/** Privacy-friendly conversion event (no cookies, no personal data). */
export async function trackEvent(
  name: string,
  path: string | null = null,
  meta: Record<string, unknown> | null = null
): Promise<void> {
  try {
    await db()
      .prepare('INSERT INTO events (id, name, path, meta) VALUES (?, ?, ?, ?)')
      .bind(newId('evt'), name, path, meta ? JSON.stringify(meta) : null)
      .run();
  } catch {
    // Analytics must never break a request (e.g. before the migration is applied).
  }
}

export async function eventSummary(since: number, limit = 30): Promise<Array<{ name: string; count: number }>> {
  const r = await db()
    .prepare(
      `SELECT name, COUNT(*) AS count FROM events
       WHERE created_at >= ? GROUP BY name ORDER BY count DESC LIMIT ?`
    )
    .bind(since, limit)
    .all<{ name: string; count: number }>();
  return r.results ?? [];
}
