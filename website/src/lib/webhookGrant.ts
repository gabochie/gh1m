import {
  approveUser,
  audit,
  ensureUser,
  getProductByPaddlePrice,
  grantProduct,
  listProducts,
  trackEvent,
  type PurchaseProvider,
} from './db';
import { sendDeliveryEmail } from './email';
import { logEvent } from './security';
import { matchProductKey, type WebhookPurchase } from './webhooks';

export interface GrantResult {
  ok: boolean;
  reason?: 'no_email' | 'no_product';
  productKey?: string;
  deliveryOk?: boolean;
}

/**
 * Shared webhook grant path: resolve the product, unlock the buyer, send the
 * delivery email and leave an audit trail. Providers only differ in parsing and
 * signature verification.
 */
export async function grantFromWebhook(
  purchase: WebhookPurchase,
  provider: Extract<PurchaseProvider, 'paylead' | 'paddle'>
): Promise<GrantResult> {
  if (!purchase.email) return { ok: false, reason: 'no_email' };

  const products = await listProducts(false);
  const hintKey = matchProductKey(purchase.productKey, products);
  let product = hintKey ? products.find((p) => p.key === hintKey) ?? null : null;
  if (!product && purchase.priceId) product = await getProductByPaddlePrice(purchase.priceId);
  if (!product) return { ok: false, reason: 'no_product' };

  const user = await ensureUser(purchase.email);
  const actor = `${provider}-webhook`;
  await grantProduct(user.id, product.key, actor, provider);
  await approveUser(user.id, actor);

  const delivery = await sendDeliveryEmail(purchase.email, {
    productKey: product.key,
    provider,
  });

  await audit(null, `webhook.${provider}.grant`, `${purchase.email}:${product.key}`, purchase.orderRef);
  await trackEvent(`purchase.${provider}`, `/api/webhooks/${provider}`, { product: product.key });

  logEvent(`webhook.${provider}.grant`, {
    product: product.key,
    emailOk: delivery.ok,
    emailDev: !!delivery.dev,
    error: delivery.error ?? null,
  });

  return { ok: true, productKey: product.key, deliveryOk: delivery.ok };
}
