import type { APIRoute } from 'astro';
import { normalizeEmail } from '../../lib/auth';
import { unsubscribeLead } from '../../lib/db';
import { logEvent, verifyUnsubscribeToken } from '../../lib/security';

const page = (title: string, message: string, status = 200) =>
  new Response(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
     <title>${title} · gh1m</title></head>
     <body style="font-family:system-ui,sans-serif;background:#f6f1e3;margin:0;padding:48px 20px;color:#102d27">
       <main style="max-width:520px;margin:0 auto;background:#fff;border:1px solid #e5dfcf;border-radius:14px;padding:28px">
         <h1 style="font-size:1.4rem;margin:0 0 12px">${title}</h1>
         <p style="line-height:1.6;margin:0 0 20px">${message}</p>
         <p style="margin:0"><a href="https://gh1m.gabochie.com" style="color:#2f6b4f">Back to gh1m</a></p>
       </main>
     </body></html>`,
    { status, headers: { 'content-type': 'text/html; charset=utf-8' } }
  );

async function handle(request: Request, url: URL): Promise<Response> {
  let email = normalizeEmail(url.searchParams.get('email'));
  let token = url.searchParams.get('token') ?? '';

  if (request.method === 'POST') {
    try {
      const data = await request.formData();
      email = normalizeEmail(data.get('email')) ?? email;
      token = String(data.get('token') || token);
    } catch {
      return page('Invalid request', 'The unsubscribe link is incomplete.', 400);
    }
  }

  if (!email || !token) return page('Invalid link', 'This unsubscribe link is incomplete.', 400);
  if (!(await verifyUnsubscribeToken(email, token))) {
    return page('Invalid link', 'This unsubscribe link is invalid or has expired.', 400);
  }

  await unsubscribeLead(email);
  logEvent('lead.unsubscribed', { source: 'email_link' });
  return page(
    'You are unsubscribed',
    'You will not get the gh1m follow-up emails. Purchase receipts and access emails are unaffected.'
  );
}

export const GET: APIRoute = ({ request, url }) => handle(request, url);
export const POST: APIRoute = ({ request, url }) => handle(request, url);
