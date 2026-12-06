import { config } from './db';

export interface SendResult {
  ok: boolean;
  dev?: boolean;
  error?: string;
}

export async function sendMagicLink(email: string, url: string): Promise<SendResult> {
  const e = config();

  if (!e.RESEND_API_KEY) {
    console.log(`[email:dev] magic link for ${email}: ${url}`);
    return { ok: true, dev: true };
  }

  const from = e.EMAIL_FROM || 'G. Abochie <onboarding@resend.dev>';
  const html = `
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

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        authorization: `Bearer ${e.RESEND_API_KEY}`,
      },
      body: JSON.stringify({
        from,
        to: email,
        subject: 'Your gh1m login link',
        html,
      }),
    });
    if (!res.ok) return { ok: false, error: `Resend ${res.status}` };
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'send failed' };
  }
}
