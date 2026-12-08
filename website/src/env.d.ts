/// <reference types="astro/client" />

import type { UserRow } from './lib/db';

declare module 'cloudflare:workers' {
  export const env: Record<string, unknown>;
}

declare global {
  interface Env {
    DB: D1Database;
    FILES: R2Bucket;
    SESSION_SECRET?: string;
    RESEND_API_KEY?: string;
    /** Brevo (formerly Sendinblue) transactional email API key — alternative to Resend. */
    BREVO_API_KEY?: string;
    /** Force provider: "resend" | "brevo". Auto-detected from which key is present when unset. */
    EMAIL_PROVIDER?: string;
    EMAIL_FROM?: string;
    OWNER_EMAILS?: string;
    PAYLEAD_STORE_URL?: string;
    PAYLEAD_AFFILIATE_URL?: string;
    SUPPORT_WHATSAPP?: string;
    /** Cloudflare Turnstile (recommended). Both keys are needed before widgets render. */
    PUBLIC_TURNSTILE_SITE_KEY?: string;
    TURNSTILE_SITE_KEY?: string;
    TURNSTILE_SECRET_KEY?: string;
    /** Optional token for an external cron service to trigger maintenance cleanup. */
    MAINTENANCE_TOKEN?: string;
    /** Paddle Billing webhook signing secret (Paddle-Signature header). */
    PADDLE_WEBHOOK_SECRET?: string;
    /** Optional Paddle API key, used to look up buyer email from customer_id. */
    PADDLE_API_KEY?: string;
    /** Optional HMAC secret for Paylead/generic payment webhooks. */
    PAYLEAD_WEBHOOK_SECRET?: string;
    /** Dummy-by-default social links; set to real profile URLs to replace. */
    SOCIAL_INSTAGRAM?: string;
    SOCIAL_TIKTOK?: string;
    SOCIAL_YOUTUBE?: string;
    SOCIAL_X?: string;
    SOCIAL_FACEBOOK?: string;
    SOCIAL_LINKEDIN?: string;
  }

  namespace App {
    interface Locals {
      user: UserRow | null;
    }
  }
}

export {};
