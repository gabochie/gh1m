import { afterEach, describe, expect, it } from 'vitest';
import { env } from 'cloudflare:workers';
import { csvCell, toCsv } from '../../src/lib/csv';
import { nurtureCutoff } from '../../src/lib/nurture';
import {
  hmacSha256Hex,
  signUnsubscribeToken,
  verifyHmacSignature,
  verifyPaddleSignature,
  verifyUnsubscribeToken,
} from '../../src/lib/security';
import {
  extractPaddlePurchase,
  extractPayleadPurchase,
  isPaddleGrantEvent,
  looksPaid,
  matchProductKey,
} from '../../src/lib/webhooks';

afterEach(() => {
  delete (env as { SESSION_SECRET?: unknown }).SESSION_SECRET;
});

const products = [
  { key: 'guide', title: 'The GH₵1,000,000 Guide' },
  { key: 'inner_circle', title: 'Inner Circle' },
];

describe('Paddle webhook parsing', () => {
  it('extracts email, product hint, price and order from a transaction', () => {
    const purchase = extractPaddlePurchase({
      event_id: 'ntf_1',
      event_type: 'transaction.completed',
      data: {
        id: 'txn_1',
        status: 'completed',
        customer_id: 'ctm_1',
        custom_data: { email: 'Buyer@Example.com', product_key: 'guide' },
        items: [{ price: { id: 'pri_1' } }],
      },
    });
    expect(purchase).toMatchObject({
      eventId: 'ntf_1',
      eventType: 'transaction.completed',
      email: 'Buyer@Example.com',
      productKey: 'guide',
      priceId: 'pri_1',
      customerId: 'ctm_1',
      orderRef: 'txn_1',
      status: 'completed',
    });
    expect(purchase && isPaddleGrantEvent(purchase)).toBe(true);
  });

  it('supports subscription events and customer email in data.customer', () => {
    const purchase = extractPaddlePurchase({
      event_id: 'ntf_2',
      event_type: 'subscription.activated',
      data: {
        id: 'sub_1',
        status: 'active',
        customer: { id: 'ctm_2', email: 'member@example.com' },
        items: [{ price: { id: 'pri_inner' } }],
      },
    });
    expect(purchase?.email).toBe('member@example.com');
    expect(purchase && isPaddleGrantEvent(purchase)).toBe(true);
  });

  it('does not grant past-due or unrelated events', () => {
    const unrelated = extractPaddlePurchase({ event_id: 'n1', event_type: 'customer.created', data: { id: 'x' } });
    expect(unrelated && isPaddleGrantEvent(unrelated)).toBe(false);
    const pastDue = extractPaddlePurchase({
      event_id: 'n2',
      event_type: 'transaction.completed',
      data: { id: 'txn', status: 'past_due' },
    });
    expect(pastDue && isPaddleGrantEvent(pastDue)).toBe(false);
  });
});

describe('Paylead webhook parsing', () => {
  it('accepts common aliases and derives an id from the order reference', () => {
    const purchase = extractPayleadPurchase({
      event: 'payment.completed',
      data: {
        customer_email: 'buyer@example.com',
        product_slug: 'inner-circle',
        reference: 'PL-123',
        status: 'paid',
        amount: 100,
      },
    });
    expect(purchase).toMatchObject({
      eventId: 'payment.completed:PL-123',
      eventType: 'payment.completed',
      email: 'buyer@example.com',
      productKey: 'inner-circle',
      orderRef: 'PL-123',
      status: 'paid',
    });
    expect(looksPaid(purchase?.eventType ?? null, purchase?.status ?? null)).toBe(true);
  });

  it('treats pending or failed events as not paid', () => {
    expect(looksPaid('payment.created', 'pending')).toBe(false);
    expect(looksPaid('payment.failed', 'failed')).toBe(false);
  });
});

describe('matchProductKey', () => {
  it('matches keys and titles ignoring punctuation and case', () => {
    expect(matchProductKey('GUIDE', products)).toBe('guide');
    expect(matchProductKey('inner-circle', products)).toBe('inner_circle');
    expect(matchProductKey('the gh1000000 guide', products)).toBe('guide');
  });

  it('returns null when it cannot match confidently', () => {
    expect(matchProductKey('mystery offer', products)).toBeNull();
    expect(matchProductKey(null, products)).toBeNull();
  });
});

describe('CSV export', () => {
  it('quotes commas, quotes and newlines', () => {
    expect(csvCell('plain')).toBe('plain');
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell('he said "hi"')).toBe('"he said ""hi"""');
    expect(csvCell('line\nbreak')).toBe('"line\nbreak"');
    expect(csvCell('=HYPERLINK("https://evil")')).toBe(`"'=HYPERLINK(""https://evil"")"`);
  });

  it('adds a BOM and CRLF rows', () => {
    const csv = toCsv(['email', 'source'], [['a@example.com', 'website']]);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('email,source\r\n');
    expect(csv).toContain('a@example.com,website\r\n');
  });
});

describe('nurture schedule', () => {
  it('subtracts the delay in seconds', () => {
    expect(nurtureCutoff(1_000_000, 2)).toBe(1_000_000 - 172_800);
    expect(nurtureCutoff(1_000_000, 7)).toBe(1_000_000 - 604_800);
  });
});

describe('webhook signatures', () => {
  const secret = 'test-secret';
  const body = JSON.stringify({ hello: 'world' });

  it('verifies a valid HMAC body and rejects tampering', async () => {
    const signature = await hmacSha256Hex(secret, body);
    expect(await verifyHmacSignature(secret, body, signature)).toBe(true);
    expect(await verifyHmacSignature(secret, body, `sha256=${signature}`)).toBe(true);
    expect(await verifyHmacSignature(secret, `${body} `, signature)).toBe(false);
  });

  it('verifies Paddle ts/h1 signatures and rejects stale timestamps', async () => {
    const ts = Math.floor(Date.now() / 1000);
    const h1 = await hmacSha256Hex(secret, `${ts}:${body}`);
    expect(await verifyPaddleSignature(body, `ts=${ts};h1=${h1}`, secret)).toBe(true);

    const stale = ts - 3600;
    const staleSig = await hmacSha256Hex(secret, `${stale}:${body}`);
    expect(await verifyPaddleSignature(body, `ts=${stale};h1=${staleSig}`, secret)).toBe(false);
  });
});

describe('unsubscribe tokens', () => {
  it('is null without a session secret and verifies when configured', async () => {
    expect(await signUnsubscribeToken('a@example.com')).toBeNull();
    (env as { SESSION_SECRET?: unknown }).SESSION_SECRET = 'session-secret';
    const token = await signUnsubscribeToken('A@Example.com');
    expect(token).toBeTruthy();
    expect(await verifyUnsubscribeToken('a@example.com', token!)).toBe(true);
    expect(await verifyUnsubscribeToken('other@example.com', token!)).toBe(false);
  });
});
