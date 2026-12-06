import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const root = fileURLToPath(new URL('../..', import.meta.url));
const publicDir = `${root}/public`;

interface ManifestIcon {
  src: string;
  sizes: string;
  type: string;
  purpose?: string;
}

interface Manifest {
  name: string;
  short_name: string;
  start_url: string;
  scope: string;
  display: string;
  theme_color: string;
  background_color: string;
  icons: ManifestIcon[];
  shortcuts: { name: string; url: string }[];
}

const manifest: Manifest = JSON.parse(
  readFileSync(`${publicDir}/manifest.webmanifest`, 'utf8')
);

function pngSize(path: string): { width: number; height: number } {
  const buffer = readFileSync(path);
  expect(buffer.toString('ascii', 1, 4)).toBe('PNG');
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

describe('web app manifest', () => {
  it('is named, installable, and scoped to the site root', () => {
    expect(manifest.name).toContain('gh1m');
    expect(manifest.short_name).toBe('gh1m');
    expect(manifest.start_url.startsWith('/')).toBe(true);
    expect(manifest.scope).toBe('/');
    expect(manifest.display).toBe('standalone');
    expect(manifest.theme_color.toLowerCase()).toBe('#102d27');
    expect(manifest.background_color.toLowerCase()).toBe('#102d27');
  });

  it('declares the required icon sizes and a maskable icon', () => {
    const sizes = manifest.icons.map((icon) => `${icon.sizes}:${icon.purpose ?? 'any'}`);
    expect(sizes).toContain('192x192:any');
    expect(sizes).toContain('512x512:any');
    expect(sizes).toContain('512x512:maskable');
  });

  it('points every icon at a real PNG with matching dimensions', () => {
    for (const icon of manifest.icons) {
      const path = `${publicDir}${icon.src}`;
      expect(existsSync(path), `${icon.src} should exist`).toBe(true);
      expect(icon.type).toBe('image/png');
      const [width, height] = icon.sizes.split('x').map(Number);
      expect(pngSize(path)).toEqual({ width, height });
    }
  });

  it('exposes shortcuts into the funnel and portal', () => {
    const urls = manifest.shortcuts.map((shortcut) => shortcut.url);
    expect(urls).toContain('/products');
    expect(urls).toContain('/app');
    for (const url of urls) expect(url.startsWith('/')).toBe(true);
  });
});

describe('service worker', () => {
  const sw = readFileSync(`${publicDir}/sw.js`, 'utf8');

  it('precaches the offline shell and app metadata', () => {
    expect(sw).toContain("const OFFLINE_URL = '/offline/'");
    expect(sw).toContain("'/manifest.webmanifest'");
    expect(sw).toContain("'/icons/icon-192.png'");
    expect(sw).toContain("'/icons/icon-512.png'");
  });

  it('never intercepts private or API routes', () => {
    expect(sw).toContain("url.pathname.startsWith('/api/')");
    expect(sw).toContain("url.pathname.startsWith('/admin')");
    expect(sw).toContain("url.pathname.startsWith('/app')");
  });

  it('uses network-first navigation with an offline fallback', () => {
    expect(sw).toContain('networkFirstPage');
    expect(sw).toContain('cache.match(OFFLINE_URL)');
    expect(sw).toContain("request.mode === 'navigate'");
  });
});

describe('static headers', () => {
  const headers = readFileSync(`${publicDir}/_headers`, 'utf8');

  it('allows the service worker at the site root and disables stale SW caching', () => {
    expect(headers).toContain('Service-Worker-Allowed: /');
    expect(headers).toContain('Cache-Control: no-cache');
  });

  it('serves the manifest with the correct content type', () => {
    expect(headers).toContain('Content-Type: application/manifest+json');
  });
});

describe('offline page', () => {
  it('ships a static offline shell at /offline/', () => {
    const page = readFileSync(`${publicDir}/offline/index.html`, 'utf8');
    expect(page).toContain("You're offline.");
    expect(page).toContain('href="/"');
    expect(page).toContain('/manifest.webmanifest');
  });
});
