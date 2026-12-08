import { config } from './db';
import { logEvent } from './security';

function envString(key: string): string {
  const value = (config() as unknown as Record<string, unknown>)[key];
  return typeof value === 'string' ? value.trim() : '';
}

/** Public site key rendered into the widget (empty when Turnstile is not configured). */
export function turnstileSiteKey(): string {
  return envString('PUBLIC_TURNSTILE_SITE_KEY') || envString('TURNSTILE_SITE_KEY');
}

/** True only when both halves are configured, so we never block users half-wired. */
export function turnstileConfigured(): boolean {
  return !!turnstileSiteKey() && !!envString('TURNSTILE_SECRET_KEY');
}

/**
 * Verify a Turnstile token. Returns true when Turnstile is not configured so
 * the site keeps working until the keys are added.
 */
export async function verifyTurnstile(request: Request, token: unknown): Promise<boolean> {
  const secret = envString('TURNSTILE_SECRET_KEY');
  if (!secret) return true;
  if (typeof token !== 'string' || token.trim() === '') return false;

  try {
    const body = new URLSearchParams({ secret, response: token.trim() });
    const ip = request.headers.get('cf-connecting-ip');
    if (ip) body.set('remoteip', ip);

    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      body,
    });
    if (!res.ok) {
      logEvent('turnstile.http_error', { status: res.status });
      return false;
    }
    const data = (await res.json()) as { success?: boolean; 'error-codes'?: string[] };
    if (!data.success) logEvent('turnstile.rejected', { codes: data['error-codes'] ?? [] });
    return !!data.success;
  } catch (err) {
    logEvent('turnstile.error', { error: err instanceof Error ? err.message : 'unknown' });
    return false;
  }
}
