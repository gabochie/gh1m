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

test.describe('installable PWA', () => {
  test('serves a valid manifest with real icons', async ({ request }) => {
    const response = await request.get('/manifest.webmanifest');
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('application/manifest+json');

    const manifest = await response.json();
    expect(manifest.display).toBe('standalone');
    expect(manifest.theme_color.toLowerCase()).toBe('#102d27');
    expect(manifest.icons.length).toBeGreaterThanOrEqual(3);

    for (const icon of manifest.icons) {
      const asset = await request.get(icon.src);
      expect(asset.status(), icon.src).toBe(200);
      expect(asset.headers()['content-type']).toContain('image/png');
    }
  });

  test('exposes PWA metadata in the document head', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('link[rel="manifest"]')).toHaveAttribute(
      'href',
      '/manifest.webmanifest'
    );
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#102d27');
    await expect(page.locator('link[rel="apple-touch-icon"]')).toHaveAttribute(
      'href',
      '/icons/apple-touch-icon.png'
    );
  });

  test('serves the service worker and offline fallback', async ({ request }) => {
    const sw = await request.get('/sw.js');
    expect(sw.status()).toBe(200);
    expect(sw.headers()['content-type']).toContain('javascript');
    expect(sw.headers()['service-worker-allowed']).toBe('/');

    const offline = await request.get('/offline/');
    expect(offline.status()).toBe(200);
  });

  test('registers a service worker in production', async ({ page }, testInfo) => {
    test.skip(
      !testInfo.project.use.baseURL?.startsWith('https://'),
      'service worker only registers on the https production build'
    );

    await page.goto('/');
    const registered = await page.evaluate(async () => {
      if (!('serviceWorker' in navigator)) return false;
      const registration = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise((resolve) => setTimeout(() => resolve(null), 8000)),
      ]);
      return registration !== null;
    });
    expect(registered).toBe(true);
  });
});
