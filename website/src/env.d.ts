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
    EMAIL_FROM?: string;
    OWNER_EMAILS?: string;
    PAYLEAD_STORE_URL?: string;
    PAYLEAD_AFFILIATE_URL?: string;
    SUPPORT_WHATSAPP?: string;
  }

  namespace App {
    interface Locals {
      user: UserRow | null;
    }
  }
}

export {};
