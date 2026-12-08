import {
  hasAnyActiveGrant,
  listLeadsDueForNurture,
  markLeadNurtured,
  trackEvent,
  type LeadRow,
} from './db';
import { sendNurtureEmail } from './email';
import { logEvent, signUnsubscribeToken } from './security';

/** Day-2 then day-7 follow-ups. Add steps here to extend the sequence. */
export const NURTURE_STEPS = [
  { fromStage: 0, toStage: 1, day: 2 as const, delayDays: 2 },
  { fromStage: 1, toStage: 2, day: 7 as const, delayDays: 7 },
];

export function nurtureCutoff(nowSeconds: number, delayDays: number): number {
  return nowSeconds - delayDays * 86400;
}

export interface NurtureResult {
  sent: number;
  failed: number;
  skipped: number;
  byDay: Record<number, number>;
}

interface DueLead {
  lead: LeadRow;
  step: (typeof NURTURE_STEPS)[number];
}

/**
 * Send due follow-ups. Safe to call from a scheduler or an admin button:
 * each lead's stage is advanced only after a successful send, so a failure is
 * retried on the next run. Oldest leads go first across both stages.
 */
export async function runNurture(origin: string, limit = 50): Promise<NurtureResult> {
  const result: NurtureResult = { sent: 0, failed: 0, skipped: 0, byDay: {} };
  const nowSeconds = Math.floor(Date.now() / 1000);

  const due: DueLead[] = [];
  for (const step of NURTURE_STEPS) {
    const leads = await listLeadsDueForNurture(
      step.fromStage,
      nurtureCutoff(nowSeconds, step.delayDays),
      limit
    );
    for (const lead of leads) due.push({ lead, step });
  }

  due.sort((a, b) => a.lead.created_at - b.lead.created_at);

  for (const { lead, step } of due.slice(0, limit)) {
    if (await hasAnyActiveGrant(lead.email)) {
      // They bought: stop the sales sequence instead of emailing an upsell.
      await markLeadNurtured(lead.id, 2);
      result.skipped += 1;
      logEvent('nurture.skipped_purchased', { stage: step.fromStage });
      continue;
    }

    const token = await signUnsubscribeToken(lead.email);
    if (!token) {
      // Never send marketing email without a working opt-out.
      result.skipped += 1;
      logEvent('nurture.skipped_no_secret', { stage: step.fromStage });
      continue;
    }
    const unsubscribeUrl = new URL('/api/unsubscribe', origin);
    unsubscribeUrl.searchParams.set('email', lead.email);
    unsubscribeUrl.searchParams.set('token', token);

    const send = await sendNurtureEmail(lead.email, step.day, {
      productKey: lead.product_key,
      unsubscribeUrl: unsubscribeUrl.toString(),
    });

    if (send.ok) {
      await markLeadNurtured(lead.id, step.toStage);
      result.sent += 1;
      result.byDay[step.day] = (result.byDay[step.day] ?? 0) + 1;
      await trackEvent('nurture.sent', null, { day: step.day });
    } else {
      result.failed += 1;
      logEvent('nurture.send_failed', {
        day: step.day,
        error: send.error ?? 'unknown',
      });
    }
  }

  logEvent('nurture.run', {
    sent: result.sent,
    failed: result.failed,
    skipped: result.skipped,
  });
  return result;
}
