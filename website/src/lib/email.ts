import { config, getProduct, isPlaceholder } from './db';

export interface SendResult {
  ok: boolean;
  dev?: boolean;
  error?: string;
}

export type EmailProvider = 'resend' | 'brevo';

interface Sender { name?: string; email: string; }

/* Parse "Name <email@host>" or bare "email@host". */
function parseFrom(from: string): Sender {
  const m = from.match(/^\s*(.*?)\s*<([^<>\s]+@[^<>\s]+)>\s*$/);
  if (m) return { name: m[1] || undefined, email: m[2] };
  return { email: from.trim() };
}

/**
 * Choose the transactional-email provider.
 *
 * EMAIL_PROVIDER=resend|brevo wins; otherwise whichever key is present is used
 * (Resend first). Returns null when no provider is configured -> dev logging.
 */
function pickProvider(e: Record<string, unknown>): EmailProvider | null {
  const resend = typeof e.RESEND_API_KEY === 'string' && e.RESEND_API_KEY.trim() !== '';
  const brevo = typeof e.BREVO_API_KEY === 'string' && e.BREVO_API_KEY.trim() !== '';
  const pref = typeof e.EMAIL_PROVIDER === 'string' ? e.EMAIL_PROVIDER.trim().toLowerCase() : '';

  if (pref === 'brevo') return brevo ? 'brevo' : null;
  if (pref === 'resend') return resend ? 'resend' : null;
  if (pref !== '') return null; // unknown provider: fall back to dev logging rather than guessing

  if (resend) return 'resend';
  if (brevo) return 'brevo';
  return null;
}

function loginEmailHtml(url: string): string {
  return `
    <div style="font-family:system-ui,sans-serif;max-width:480px;margin:0 auto;padding:24px">
      <h2 style="color:#102D27">Your gh1m login link</h2>
      <p>Tap the button below to log in. This link expires in <strong>15 minutes</strong> and can be used once.</p>
      <p style="margin:28px 0">
        <a href="${url}" style="background:#102D27;color:#CFB560;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:600">
          Log in to gh1m
        </a>
      </p>
      <p style="color:#666;font-size:13px">If you didn't request this, you can safely ignore this email.</p>
    </div>`;
}

const SUBJECT = 'Your gh1m login link';

async function sendViaResend(apiKey: string, from: string, to: string, html: string, subject = SUBJECT): Promise<SendResult> {
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { 'content-type': 'application/json', authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({ from, to, subject, html }),
    });
    if (!res.ok) return { ok: false, error: `Resend ${res.status}` };
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'send failed' };
  }
}

/** Brevo (formerly Sendinblue) transactional email API v3. */
async function sendViaBrevo(apiKey: string, from: string, to: string, html: string, subject = SUBJECT): Promise<SendResult> {
  const sender = parseFrom(from);
  try {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        'api-key': apiKey,
      },
      body: JSON.stringify({
        sender,
        to: [{ email: to }],
        subject,
        htmlContent: html,
      }),
    });
    if (!res.ok) return { ok: false, error: `Brevo ${res.status}` };
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'send failed' };
  }
}

export async function sendMagicLink(email: string, url: string): Promise<SendResult> {
  const e = config() as unknown as Record<string, unknown>;
  const provider = pickProvider(e);

  if (!provider) {
    console.log(`[email:dev] magic link for ${email}: ${url}`);
    return { ok: true, dev: true };
  }

  const from = (typeof e.EMAIL_FROM === 'string' && e.EMAIL_FROM.trim()) || 'G. Abochie <gh1m@gabochie.com>';
  const html = loginEmailHtml(url);

  if (provider === 'brevo') {
    return sendViaBrevo(String(e.BREVO_API_KEY), from, email, html);
  }
  return sendViaResend(String(e.RESEND_API_KEY), from, email, html);
}

async function getDeliveryProductUrl(productKey: string | null, purchaseProvider: 'paylead' | 'paddle' | 'manual'): Promise<string> {
  const product = productKey ? await getProduct(productKey) : null;

  if (purchaseProvider === 'paddle') {
    if (product?.paddle_url && !isPlaceholder(product.paddle_url)) return product.paddle_url;
    return productKey ? `https://gh1m.gabochie.com/products/${productKey}` : 'https://gh1m.paylead.app/';
  }
  if (purchaseProvider === 'manual') {
    return productKey ? `https://gh1m.gabochie.com/products/${productKey}` : 'https://gh1m.paylead.app/';
  }
  if (product?.paylead_url && !isPlaceholder(product.paylead_url)) return product.paylead_url;
  return (productKey && PRODUCT_URLS[productKey]) || 'https://gh1m.paylead.app/';
}

export async function sendDeliveryEmail(email: string, opts?: { productKey?: string | null; provider?: 'paylead' | 'paddle' | 'manual' | null }): Promise<SendResult> {
  const e = config() as unknown as Record<string, unknown>;
  const provider = pickProvider(e);
  const purchaseProvider = opts?.provider ?? 'paylead';
  const productKey = opts?.productKey ?? null;

  if (!provider) {
    console.log(`[email:dev] delivery for ${email}: ${productKey} (${purchaseProvider})`);
    return { ok: true, dev: true };
  }

  const from = (typeof e.EMAIL_FROM === 'string' && e.EMAIL_FROM.trim()) || 'G. Abochie <gh1m@gabochie.com>';
  const productUrl = await getDeliveryProductUrl(productKey, purchaseProvider);
  const approvedLine =
    purchaseProvider === 'paddle'
      ? '<p>Your Paddle payment was approved — and your access has been unlocked.</p>'
      : purchaseProvider === 'manual'
        ? '<p>Your manual payment was approved — and your access has been unlocked.</p>'
        : `<p>Your purchase was approved${productKey ? ` — <strong>${productKey}</strong> — ` : ''}and your access has been unlocked.</p>`;
  const productLine = productKey ? `<p>This is for your <strong>${productKey}</strong> access.</p>` : '';
  const html = `
    <div style="font-family:system-ui,sans-serif;max-width:480px;margin:0 auto;padding:24px">
      <h2 style="color:#102D27">Your gh1m access is ready</h2>
      ${approvedLine}
      <p style="margin:28px 0">
        <a href="${productUrl}" style="background:#102D27;color:#CFB560;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:600">
          Go to your product
        </a>
      </p>
      ${productLine}
      <p style="color:#666;font-size:13px">If you didn't expect this, you can safely ignore this email.</p>
    </div>`;

  if (provider === 'brevo') {
    return sendViaBrevo(String(e.BREVO_API_KEY), from, email, html, 'Your gh1m access is ready');
  }
  return sendViaResend(String(e.RESEND_API_KEY), from, email, html, 'Your gh1m access is ready');
}

const PRODUCT_URLS: Record<string, string> = {
  guide: 'https://gh1m.paylead.app/ssahia',
  toolkit: 'https://gh1m.paylead.app/sn3hzh',
  vault: 'https://gh1m.paylead.app/rhd0tw',
  method: 'https://gh1m.paylead.app/ubbevy',
  inner_circle: 'https://gh1m.paylead.app/xw6ogv',
};

export async function sendLeadEmail(email: string, opts?: { productKey?: string | null }): Promise<SendResult> {
  const e = config() as unknown as Record<string, unknown>;
  const provider = pickProvider(e);

  if (!provider) {
    console.log(`[email:dev] lead welcome for ${email}: captured via website opt-in`);
    return { ok: true, dev: true };
  }

  const from = (typeof e.EMAIL_FROM === 'string' && e.EMAIL_FROM.trim()) || 'G. Abochie <gh1m@gabochie.com>';
  const productKey = opts?.productKey ?? null;
  const productUrl = await getDeliveryProductUrl(productKey, 'paylead');
  const productLine = productKey ? `<p>This is for your <strong>${productKey}</strong> access — we'll get you sorted shortly.</p>` : '';
  const html = `
    <div style="font-family:system-ui,sans-serif;max-width:480px;margin:0 auto;padding:24px">
      <h2 style="color:#102D27">Welcome to gh1m — you're on the list</h2>
      <p>Tap the button below to get your cheat code and start building.</p>
      <p style="margin:28px 0">
        <a href="${productUrl}" style="background:#102D27;color:#CFB560;padding:12px 22px;border-radius:8px;text-decoration:none;font-weight:600">
          Get the cheat code
        </a>
      </p>
      ${productLine}
      <p style="color:#666;font-size:13px">If you didn't expect this, you can safely ignore this email.</p>
    </div>`;

  if (provider === 'brevo') {
    return sendViaBrevo(String(e.BREVO_API_KEY), from, email, html);
  }
  return sendViaResend(String(e.RESEND_API_KEY), from, email, html);
}

/* ---------------- manual payment claim emails ---------------- */

async function sendTransactional(to: string, subject: string, html: string): Promise<SendResult> {
  const e = config() as unknown as Record<string, unknown>;
  const provider = pickProvider(e);
  if (!provider) {
    console.log(`[email:dev] ${subject} -> ${to}`);
    return { ok: true, dev: true };
  }
  const from = (typeof e.EMAIL_FROM === 'string' && e.EMAIL_FROM.trim()) || 'G. Abochie <gh1m@gabochie.com>';
  if (provider === 'brevo') return sendViaBrevo(String(e.BREVO_API_KEY), from, to, html, subject);
  return sendViaResend(String(e.RESEND_API_KEY), from, to, html, subject);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function sendClaimReceivedEmail(
  email: string,
  opts: { productTitle?: string | null; reference?: string | null }
): Promise<SendResult> {
  const product = opts.productTitle ? escapeHtml(opts.productTitle) : 'your product';
  const ref = opts.reference ? `<p>Reference: <strong>${escapeHtml(opts.reference)}</strong></p>` : '';
  const html = `
    <div style="font-family:system-ui,sans-serif;max-width:480px;margin:0 auto;padding:24px">
      <h2 style="color:#102D27">We received your manual payment claim</h2>
      <p>We are checking the transfer for <strong>${product}</strong>. You will get another email as soon as it is approved.</p>
      ${ref}
      <p style="color:#666;font-size:13px">Keep your payment receipt until access is confirmed.</p>
    </div>`;
  return sendTransactional(email, 'We received your gh1m payment claim', html);
}

export async function sendOwnerClaimEmail(opts: {
  buyerEmail: string;
  productTitle?: string | null;
  productKey?: string | null;
  reference?: string | null;
  amountGhs?: number | null;
  note?: string | null;
}): Promise<SendResult> {
  const owners = String((config() as unknown as Record<string, unknown>).OWNER_EMAILS || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  const to = owners[0] || 'gh1m@gabochie.com';
  const rows = [
    ['Buyer', opts.buyerEmail],
    ['Product', opts.productTitle || opts.productKey || 'unknown'],
    ['Reference', opts.reference || '—'],
    ['Amount (GHS)', opts.amountGhs ? String(opts.amountGhs) : '—'],
    ['Note', opts.note || '—'],
  ]
    .map(
      ([k, v]) =>
        `<tr><td style="padding:4px 12px 4px 0;color:#666">${k}</td><td>${escapeHtml(String(v))}</td></tr>`
    )
    .join('');

  const html = `
    <div style="font-family:system-ui,sans-serif;max-width:560px;margin:0 auto;padding:24px">
      <h2 style="color:#102D27">New manual payment claim</h2>
      <p>Verify the transfer, then approve it in the admin dashboard.</p>
      <table style="border-collapse:collapse">${rows}</table>
      <p style="margin-top:20px">
        <a href="https://gh1m.gabochie.com/admin" style="background:#102D27;color:#CFB560;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600">
          Open admin
        </a>
      </p>
    </div>`;
  return sendTransactional(to, `Manual claim — ${opts.productKey || 'product'} — ${opts.buyerEmail}`, html);
}
