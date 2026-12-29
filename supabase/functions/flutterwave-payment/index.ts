import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@3.23.8';
import { dispatchEmergency } from '../_shared/n8n.ts';

const InitializeSchema = z.object({
  action: z.literal('initialize'),
  reference: z.string().trim().min(6).max(80),
  email: z.string().trim().email().max(160),
  redirect_path: z.enum(['/hospital', '/institution']),
});

const VerifySchema = z.object({
  action: z.literal('verify'),
  reference: z.string().trim().min(6).max(80),
  transaction_id: z.coerce.string().regex(/^\d+$/),
});

function admin() {
  return createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

function allowedOrigin(req: Request) {
  const raw = req.headers.get('origin');
  if (!raw) return null;
  try {
    const url = new URL(raw);
    const host = url.hostname.toLowerCase();

    const configuredOrigins = new Set<string>();
    const publicSite = Deno.env.get('PUBLIC_SITE_URL')?.trim();
    if (publicSite) {
      try {
        configuredOrigins.add(new URL(publicSite).origin);
      } catch {
        /* ignore malformed env */
      }
    }
    const extraOrigins = Deno.env.get('ALLOWED_ORIGINS')?.trim();
    if (extraOrigins) {
      for (const item of extraOrigins.split(',')) {
        try {
          configuredOrigins.add(new URL(item.trim()).origin);
        } catch {
          /* ignore malformed item */
        }
      }
    }

    const allowed =
      host === 'localhost' ||
      host === '127.0.0.1' ||
      host === 'donormatch.ng' ||
      host.endsWith('.donormatch.ng') ||
      host.endsWith('.vercel.app') ||
      configuredOrigins.has(url.origin);

    return allowed ? url.origin : null;
  } catch {
    return null;
  }
}

async function flutterwave(path: string, init?: RequestInit) {
  const key = Deno.env.get('FLUTTERWAVE_SECRET_KEY');
  if (!key) throw new Error('Flutterwave is not configured');
  const response = await fetch(`https://api.flutterwave.com/v3${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || payload?.status === 'error') {
    throw new Error(payload?.message || 'Flutterwave request failed');
  }
  return payload;
}

async function paymentResult(reference: string, alert?: { status: string; matched_donors: number | null; error?: string }) {
  const supabase = admin();
  const { data: payment } = await supabase
    .from('payments')
    .select('blood_request_id, institution_account_id')
    .eq('reference', reference)
    .maybeSingle();
  if (!payment) throw new Error('Payment record not found');

  if (payment.blood_request_id) {
    const { data: request } = await supabase
      .from('blood_requests')
      .select('blood_type, state')
      .eq('id', payment.blood_request_id)
      .single();
    const compatibleByType: Record<string, string[]> = {
      'A+': ['A+', 'A-', 'O+', 'O-'], 'A-': ['A-', 'O-'], 'B+': ['B+', 'B-', 'O+', 'O-'],
      'B-': ['B-', 'O-'], 'AB+': ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'],
      'AB-': ['A-', 'B-', 'AB-', 'O-'], 'O+': ['O+', 'O-'], 'O-': ['O-'],
    };
    const compatible = compatibleByType[String(request?.blood_type)] ?? [String(request?.blood_type)];
    const stateTerm = request?.state ? String(request.state).replace(/\s*\(.*?\)\s*/g, '').trim() : '';
    let donorQuery = supabase.from('donor_registrations').select('id', { count: 'exact', head: true }).in('blood_type', compatible);
    if (stateTerm) donorQuery = donorQuery.ilike('city', `%${stateTerm}%`);
    const { count } = await donorQuery;
    return {
      ok: true,
      matched_donors: alert?.matched_donors ?? count ?? 0,
      compatible_types: compatible,
      alert_status: alert?.status ?? null,
      alert_error: alert?.error ?? null,
    };
  }

  const { data: account } = await supabase
    .from('institution_accounts')
    .select('id, institution_name, institution_type, contact_person, email, state, lga, status, proposal_sent_at, interview_at, trial_started_at, trial_ends_at, next_billing_at, monthly_fee_ngn, access_code, institution_code, plan_code, mobilisations_used')
    .eq('id', payment.institution_account_id)
    .single();
  return { ok: true, account };
}

async function verifyAndFulfill(reference: string, transactionId: string) {
  const supabase = admin();
  const { data: payment, error } = await supabase
    .from('payments')
    .select('id, reference, amount_ngn, currency, status, blood_request_id, institution_account_id')
    .eq('reference', reference)
    .maybeSingle();
  if (error || !payment) throw new Error('Payment record not found');
  if (payment.status === 'succeeded') return paymentResult(reference);

  const verified = await flutterwave(`/transactions/${transactionId}/verify`);
  const tx = verified?.data;
  if (!tx || tx.status !== 'successful' || tx.tx_ref !== reference || Number(tx.amount) < Number(payment.amount_ngn) || tx.currency !== payment.currency) {
    await supabase.from('payments').update({ status: 'failed', failure_reason: 'Flutterwave verification mismatch' }).eq('id', payment.id).eq('status', 'pending');
    throw new Error('Payment could not be verified');
  }

  const now = new Date();
  const { data: claimed } = await supabase
    .from('payments')
    .update({ status: 'succeeded', paid_at: now.toISOString(), provider: 'flutterwave', provider_transaction_id: String(tx.id), failure_reason: null })
    .eq('id', payment.id)
    .eq('status', 'pending')
    .select('id');

  let alert: { status: string; matched_donors: number | null; error?: string } | undefined;

  if (claimed?.length) {
    if (payment.blood_request_id) {
      await supabase.from('blood_requests').update({ payment_status: 'paid', status: 'matching' }).eq('id', payment.blood_request_id);
      const dispatched = await dispatchEmergency(supabase, String(payment.blood_request_id));
      alert = { status: dispatched.status, matched_donors: dispatched.matched_donors, error: dispatched.error };
    } else if (payment.institution_account_id) {
      const { data: account } = await supabase.from('institution_accounts').select('next_billing_at').eq('id', payment.institution_account_id).single();
      const current = account?.next_billing_at ? new Date(account.next_billing_at) : now;
      const base = current > now ? current : now;
      base.setDate(base.getDate() + 30);
      await supabase
        .from('institution_accounts')
        .update({ status: 'active', next_billing_at: base.toISOString(), mobilisations_used: 0 })
        .eq('id', payment.institution_account_id);
    }
  }
  return paymentResult(reference, alert);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  try {
    const webhookHash = req.headers.get('verif-hash');
    if (webhookHash) {
      if (webhookHash !== Deno.env.get('FLUTTERWAVE_WEBHOOK_HASH')) return json({ error: 'Invalid webhook signature' }, 401);
      const event = await req.json();
      if (event?.event === 'charge.completed' && event?.data?.id && event?.data?.tx_ref) {
        await verifyAndFulfill(String(event.data.tx_ref), String(event.data.id));
      }
      return json({ received: true });
    }

    const body = await req.json().catch(() => null);
    const initialize = InitializeSchema.safeParse(body);
    if (initialize.success) {
      const origin = allowedOrigin(req);
      if (!origin) return json({ error: 'Invalid checkout origin' }, 400);
      const { reference, email, redirect_path } = initialize.data;
      const supabase = admin();
      const { data: payment } = await supabase
        .from('payments')
        .select('reference, amount_ngn, currency, status, payer_name, payer_contact, purpose')
        .eq('reference', reference)
        .maybeSingle();
      if (!payment || payment.status !== 'pending') return json({ error: 'This payment is no longer available' }, 409);
      const response = await flutterwave('/payments', {
        method: 'POST',
        body: JSON.stringify({
          tx_ref: payment.reference,
          amount: payment.amount_ngn,
          currency: payment.currency,
          redirect_url: `${origin}${redirect_path}`,
          customer: { email, name: payment.payer_name || undefined, phonenumber: payment.payer_contact || undefined },
          customizations: { title: 'DonorMatch.ng', description: payment.purpose === 'blood_request' ? 'Blood request coordination fee' : 'Institution monthly subscription' },
          meta: { purpose: payment.purpose },
        }),
      });
      if (!response?.data?.link) throw new Error('Flutterwave did not return a checkout link');
      return json({ checkout_url: response.data.link });
    }

    const verify = VerifySchema.safeParse(body);
    if (verify.success) {
      return json(await verifyAndFulfill(verify.data.reference, verify.data.transaction_id));
    }
    return json({ error: 'Invalid payment request' }, 400);
  } catch (error) {
    return json({ error: error instanceof Error ? error.message : 'Payment service error' }, 500);
  }
});