/**
 * Provider webhook parsing. Kept dependency-free so it can be unit tested and
 * reused by the Paddle and Paylead endpoints.
 *
 * Paddle Billing docs: https://developer.paddle.com/webhooks/overview
 */

export interface WebhookPurchase {
  eventId: string;
  eventType: string;
  email: string | null;
  productKey: string | null;
  priceId: string | null;
  customerId: string | null;
  orderRef: string | null;
  status: string | null;
}

type Dict = Record<string, unknown>;

function asDict(value: unknown): Dict | null {
  return value && typeof value === 'object' && !Array.isArray(value) ? (value as Dict) : null;
}

function str(value: unknown): string | null {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    return trimmed ? trimmed : null;
  }
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return null;
}

/** First non-empty string from a list of candidate values. */
function firstStr(...values: unknown[]): string | null {
  for (const value of values) {
    const found = str(value);
    if (found) return found;
  }
  return null;
}

/** Extract the fields we care about from a Paddle Billing notification. */
export function extractPaddlePurchase(payload: unknown): WebhookPurchase | null {
  const root = asDict(payload);
  if (!root) return null;
  const data = asDict(root.data) ?? {};
  const custom = asDict(data.custom_data) ?? {};
  const items = Array.isArray(data.items) ? data.items : [];
  const item = asDict(items[0]) ?? {};
  const price = asDict(item.price) ?? {};

  const eventType = firstStr(root.event_type, root.event) ?? 'unknown';
  const eventId = firstStr(root.event_id, root.notification_id, root.id, data.id);
  if (!eventId) return null;

  return {
    eventId,
    eventType,
    email: firstStr(custom.email, custom.customer_email, asDict(data.customer)?.email),
    productKey: firstStr(custom.product_key, custom.product),
    priceId: firstStr(price.id, item.price_id, data.price_id),
    customerId: firstStr(data.customer_id, asDict(data.customer)?.id),
    orderRef: firstStr(data.id, data.transaction_id, data.order_id),
    status: firstStr(data.status),
  };
}

export function isPaddleGrantEvent(purchase: WebhookPurchase): boolean {
  if (!['transaction.completed', 'subscription.activated', 'subscription.created'].includes(purchase.eventType)) {
    return false;
  }
  // Only block when the payload explicitly says the payment is not usable.
  if (purchase.status && /(past_due|unpaid|canceled|cancelled|paused)/i.test(purchase.status)) return false;
  return true;
}

/**
 * Extract fields from a Paylead (or generic payment) webhook. Paylead does not
 * publish a stable public schema, so common aliases are accepted. Keep the
 * contract simple and require an HMAC signature at the endpoint.
 */
export function extractPayleadPurchase(payload: unknown): WebhookPurchase | null {
  const root = asDict(payload);
  if (!root) return null;
  const data = asDict(root.data) ?? {};

  const eventType = firstStr(root.event, root.event_type, root.type, data.event, data.event_type) ?? 'payment';
  const orderRef = firstStr(
    data.order_id,
    data.order_ref,
    data.reference,
    data.transaction_id,
    data.txn_id,
    root.order_id,
    root.reference
  );
  let eventId = firstStr(
    root.event_id,
    root.id,
    root.delivery_id,
    data.event_id,
    data.id,
    data.delivery_id,
    data.transaction_id
  );
  // Some providers only send an order reference. Derive a stable id from it.
  if (!eventId && orderRef) eventId = `${eventType}:${orderRef}`;
  if (!eventId) return null;

  const productHint = firstStr(
    data.product_key,
    data.product,
    data.product_slug,
    data.product_id,
    root.product_key,
    root.product
  );

  return {
    eventId,
    eventType,
    email: firstStr(data.email, data.customer_email, data.buyer_email, root.email, root.customer_email),
    productKey: productHint,
    priceId: firstStr(data.price_id, data.price),
    customerId: firstStr(data.customer_id, root.customer_id),
    orderRef,
    status: firstStr(data.status, root.status),
  };
}

/** True when an event label/status looks like a successful payment. */
export function looksPaid(eventType: string | null, status: string | null): boolean {
  const haystack = `${eventType ?? ''} ${status ?? ''}`.toLowerCase();
  return /(paid|completed|complete|success|successful|approved|active)/.test(haystack);
}

function normalize(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

/**
 * Match a free-text product hint ("guide", "GH1M Guide", "inner_circle") to a
 * product key. Returns null rather than guessing across offers.
 */
export function matchProductKey(
  hint: string | null,
  products: Array<{ key: string; title: string }>
): string | null {
  if (!hint) return null;
  const wanted = normalize(hint);
  if (!wanted) return null;

  for (const product of products) {
    if (normalize(product.key) === wanted || normalize(product.title) === wanted) return product.key;
  }
  for (const product of products) {
    const key = normalize(product.key);
    if (key.length >= 4 && (wanted.includes(key) || key.includes(wanted))) return product.key;
  }
  return null;
}
