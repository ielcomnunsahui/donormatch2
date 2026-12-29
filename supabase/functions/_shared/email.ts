export interface EmailSendResult {
  status: 'sent' | 'queued' | 'failed';
  error: string | null;
}

export interface EmailPayload {
  to: string | string[];
  cc?: string | string[];
  from?: string;
  subject: string;
  text: string;
  html?: string;
  replyTo?: string;
}

/**
 * Shared transactional email sender for DonorMatch.ng Supabase Edge Functions.
 * Sends directly via Resend REST API (https://api.resend.com/emails) using RESEND_API_KEY.
 * Never throws: always returns structured delivery status so save-first workflows succeed cleanly.
 */
export async function sendTransactionalEmail(payload: EmailPayload): Promise<EmailSendResult> {
  const apiKey = Deno.env.get('RESEND_API_KEY')?.trim();

  if (!apiKey) {
    return { status: 'queued', error: 'No RESEND_API_KEY configured in Edge Function secrets' };
  }

  const toList = Array.isArray(payload.to) ? payload.to : [payload.to];
  const ccList = payload.cc ? (Array.isArray(payload.cc) ? payload.cc : [payload.cc]).filter(Boolean) : [];
  const from = payload.from?.trim() || Deno.env.get('RESEND_FROM_EMAIL')?.trim() || 'DonorMatch.ng <hello@donormatch.ng>';

  const body: Record<string, unknown> = {
    from,
    to: toList,
    subject: payload.subject,
    text: payload.text,
  };
  if (payload.html) body.html = payload.html;
  if (ccList.length > 0) body.cc = ccList;
  if (payload.replyTo) body.reply_to = payload.replyTo;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);

  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) {
      const errText = (await res.text()).slice(0, 400);
      return { status: 'failed', error: `${res.status} ${errText}` };
    }
    return { status: 'sent', error: null };
  } catch (e) {
    return {
      status: 'failed',
      error: e instanceof Error ? (e.name === 'AbortError' ? 'Email request timed out' : e.message) : 'Send error',
    };
  } finally {
    clearTimeout(timer);
  }
}

export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
