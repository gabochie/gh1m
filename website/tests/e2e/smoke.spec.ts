import { expect, test } from '@playwright/test';

test.describe('public surface', () => {
  test('home renders the core offer', async ({ page }) => {
    const response = await page.goto('/');
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('GH₵1,000,000');
    await expect(page).toHaveTitle(/gh1m/);
  });

  test('products page renders', async ({ page }) => {
    const response = await page.goto('/products');
    expect(response?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  });

  test('login page renders', async ({ page }) => {
    const response = await page.goto('/login');
    expect(response?.status()).toBe(200);
    await expect(page.locator('form')).toBeVisible();
  });

  test('robots.txt keeps private areas out of search', async ({ request }) => {
    const response = await request.get('/robots.txt');
    expect(response.status()).toBe(200);
    const body = await response.text();
    expect(body).toContain('Disallow: /app');
    expect(body).toContain('Disallow: /admin');
  });
});

test.describe('security and access control', () => {
  test('serves hardening headers', async ({ request }) => {
    const response = await request.get('/');
    const headers = response.headers();
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['x-frame-options']).toBe('DENY');
    expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
  });

  test('member portal requires authentication', async ({ request }) => {
    const response = await request.get('/app', { maxRedirects: 0 });
    expect([301, 302, 303, 307, 308]).toContain(response.status());
    expect(response.headers()['location']).toContain('/login');
  });

  test('admin area requires authentication', async ({ request }) => {
    const response = await request.get('/admin', { maxRedirects: 0 });
    expect([301, 302, 303, 307, 308]).toContain(response.status());
    expect(response.headers()['location']).toBeTruthy();
  });
});
