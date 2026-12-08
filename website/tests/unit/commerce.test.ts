import { describe, expect, it } from 'vitest';
import { isPlaceholder, listBuyOptions, providerFromSource, type ProductRow } from '../../src/lib/db';

function product(overrides: Partial<ProductRow> = {}): ProductRow {
  return {
    id: 'prod_1',
    key: 'guide',
    title: 'Guide',
    blurb: null,
    price_ghs: 100,
    paylead_url: 'https://gh1m.paylead.app/ssahia',
    paddle_url: null,
    paddle_price_id: null,
    cover_url: null,
    r2_key: null,
    visible: 1,
    position: 1,
    ...overrides,
  };
}

describe('isPlaceholder', () => {
  it('treats empty values and bracketed placeholders as missing', () => {
    expect(isPlaceholder(null)).toBe(true);
    expect(isPlaceholder('')).toBe(true);
    expect(isPlaceholder('[PADDLE_CHECKOUT_URL_GUIDE]')).toBe(true);
    expect(isPlaceholder('https://example.com/REPLACE_ME')).toBe(true);
  });

  it('accepts real URLs', () => {
    expect(isPlaceholder('https://gh1m.paylead.app/ssahia')).toBe(false);
  });
});

describe('listBuyOptions', () => {
  it('returns Paylead first and Paddle second when both are configured', () => {
    const options = listBuyOptions(
      product({ paddle_url: 'https://checkout.paddle.com/abc' })
    );
    expect(options.map((o) => o.provider)).toEqual(['paylead', 'paddle']);
  });

  it('omits placeholder providers', () => {
    const options = listBuyOptions(
      product({ paylead_url: '[PAYLEAD_GUIDE_URL]', paddle_url: 'https://checkout.paddle.com/abc' })
    );
    expect(options).toHaveLength(1);
    expect(options[0].provider).toBe('paddle');
  });

  it('returns no options when neither provider is configured', () => {
    expect(listBuyOptions(product({ paylead_url: null, paddle_url: null }))).toEqual([]);
  });
});

describe('providerFromSource', () => {
  it('maps each stored grant source to the delivery provider', () => {
    expect(providerFromSource('paylead')).toBe('paylead');
    expect(providerFromSource('paddle')).toBe('paddle');
    expect(providerFromSource('manual')).toBe('manual');
    expect(providerFromSource('code')).toBe('manual');
    expect(providerFromSource(null)).toBe('paylead');
    expect(providerFromSource('unknown')).toBe('paylead');
  });
});
