import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@3.23.8';

const MONTHLY_FEE_NGN = 100000;
const TRIAL_DAYS = 30;

const RegisterSchema = z.object({
  action: z.literal('register'),
  institution_name: z.string().trim().min(2).max(160),
  institution_type: z.enum(['hospital', 'clinic', 'diagnostic', 'blood_bank', 'institution']),
  contact_person: z.string().trim().min(2).max(80),
  email: z.string().trim().email().max(160),
  phone: z.string().trim().min(7).max(20),
  state: z.string().trim().min(2).max(80),
  lga: z.string().trim().min(2).max(80),
  address: z.string().trim().max(240).optional().nullable(),
  bed_count: z.coerce.number().int().min(0).max(10000).optional().nullable(),
  notes: z.string().trim().max(1000).optional().nullable(),
  plan_code: z.enum(['essential', 'plus', 'priority', 'institutional']).optional(),
});

const StatusSchema = z.object({
  action: z.literal('status'),
  email: z.string().trim().email().max(160),
  access_code: z.string().trim().min(4).max(16),
});

const PaySchema = z.object({
  action: z.literal('start-subscription-payment'),
  email: z.string().trim().email().max(160),
  access_code: z.string().trim().min(4).max(16),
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

function addDays(date: Date, days: number) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function money(n: number) {
  return `NGN ${n.toLocaleString('en-NG')}`;
}

function proposalEmail(name: string, contact: string, trialEnds: string, code: string, institutionId = '') {
  const subject = `DonorMatch.ng partnership proposal for ${name}`;
  const body = `Dear ${contact},

Thank you for registering ${name} on DonorMatch.ng, Nigeria's real-time blood access network.

Attached to this message is our partnership proposal covering:
  1. Real-time donor matching with geofenced alerts (app, SMS and USSD)
  2. Hospital dashboard for blood requests and inventory tracking
  3. Donor impact notifications and verification workflow
  4. Service levels, data protection and onboarding support

Next steps
  1. Our partnerships team will contact you within 2 business days to schedule an interview/meeting.
  2. After the meeting your institution begins a ${TRIAL_DAYS}-day free trial (ends ${trialEnds}).
  3. To continue after the trial, the subscription is ${money(MONTHLY_FEE_NGN)} per month.

Your DonorMatch ID is ${institutionId}. Quote it in every request and conversation with our team.

Your institution access code is ${code}. Use it with this email address on the Institutions page to track your onboarding status, trial countdown and billing.

Warm regards,
The DonorMatch.ng Partnerships Team
hello@donormatch.ng`;
  return { subject, body };
}

async function trySend(to: string, subject: string, body: string) {
  const apiKey = Deno.env.get('RESEND_API_KEY')?.trim();
  if (!apiKey) return { status: 'queued', error: 'No RESEND_API_KEY configured in Edge Function secrets' };
  const from = Deno.env.get('RESEND_FROM_EMAIL')?.trim() || 'DonorMatch.ng <hello@donormatch.ng>';
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: [to],
        cc: ['team.donormatch@gmail.com'],
        reply_to: 'team.donormatch@gmail.com',
        subject,
        text: body,
      }),
      signal: controller.signal,
    });
    if (!res.ok) return { status: 'failed', error: `${res.status} ${(await res.text()).slice(0, 400)}` };
    return { status: 'sent', error: null as string | null };
  } catch (e) {
    return { status: 'failed', error: e instanceof Error ? e.message : 'send error' };
  } finally {
    clearTimeout(timer);
  }
}

function publicAccount(a: Record<string, unknown>) {
  return {
    id: a.id,
    institution_name: a.institution_name,
    institution_type: a.institution_type,
    contact_person: a.contact_person,
    email: a.email,
    state: a.state,
    lga: a.lga,
    status: a.status,
    proposal_sent_at: a.proposal_sent_at,
    plan_code: a.plan_code,
    mobilisations_used: a.mobilisations_used,
    interview_at: a.interview_at,
    trial_started_at: a.trial_started_at,
    trial_ends_at: a.trial_ends_at,
    next_billing_at: a.next_billing_at,
    monthly_fee_ngn: a.monthly_fee_ngn,
    access_code: a.access_code,
    institution_code: a.institution_code,
  };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') return json({ error: 'Invalid request body' }, 400);
    const supabase = admin();

    if (body.action === 'register') {
      const parsed = RegisterSchema.safeParse(body);
      if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);
      const d = parsed.data;

      const { data: existing } = await supabase
        .from('institution_accounts')
        .select('id')
        .ilike('email', d.email)
        .maybeSingle();
      if (existing) {
        return json({ error: 'An institution is already registered with this email address.' }, 409);
      }

      const now = new Date();
      const trialEnds = addDays(now, TRIAL_DAYS);

      const planCode = d.plan_code ?? 'essential';
      const { data: plan } = await supabase
        .from('subscription_plans')
        .select('monthly_fee_ngn')
        .eq('code', planCode)
        .maybeSingle();
      const monthlyFee = Number(plan?.monthly_fee_ngn ?? MONTHLY_FEE_NGN);


      const { data: account, error } = await supabase
        .from('institution_accounts')
        .insert({
          institution_name: d.institution_name,
          institution_type: d.institution_type,
          contact_person: d.contact_person,
          email: d.email,
          phone: d.phone,
          state: d.state,
          lga: d.lga,
          address: d.address || null,
          bed_count: d.bed_count ?? null,
          notes: d.notes || null,
          status: 'trial',
          proposal_sent_at: now.toISOString(),
          trial_started_at: now.toISOString(),
          trial_ends_at: trialEnds.toISOString(),
          next_billing_at: trialEnds.toISOString(),
          monthly_fee_ngn: monthlyFee,
          plan_code: planCode,
        })
        .select('*')
        .single();
      if (error) return json({ error: error.message }, 400);

      const { data: hospitalRow } = await supabase
        .from('hospitals')
        .insert({
          name: d.institution_name,
          state: d.state,
          lga: d.lga,
          is_registered: true,
        })
        .select('hospital_code')
        .single();

      const { subject, body: text } = proposalEmail(
        d.institution_name,
        d.contact_person,
        trialEnds.toDateString(),
        account.access_code,
        account.institution_code,
      );
      const sent = await trySend(d.email, subject, text);
      await supabase.from('email_log').insert({
        institution_account_id: account.id,
        to_email: d.email,
        subject,
        body: text,
        template: 'partnership_proposal',
        status: sent.status,
        error: sent.error,
      });

      return json({
        account: publicAccount(account),
        hospital_code: hospitalRow?.hospital_code ?? null,
        email_status: sent.status,
      });
    }

    if (body.action === 'status' || body.action === 'start-subscription-payment') {
      const parsed = (body.action === 'status' ? StatusSchema : PaySchema).safeParse(body);
      if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);
      const { email, access_code } = parsed.data;

      const { data: account, error } = await supabase
        .from('institution_accounts')
        .select('*')
        .ilike('email', email)
        .eq('access_code', access_code.toUpperCase())
        .maybeSingle();
      if (error) return json({ error: error.message }, 400);
      if (!account) return json({ error: 'No institution found for that email and access code.' }, 404);

      if (body.action === 'status') return json({ account: publicAccount(account) });

      const reference = `DM-SUB-${Date.now().toString(36).toUpperCase()}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;

      await supabase.from('payments').insert({
        purpose: 'institution_subscription',
        reference,
        amount_ngn: account.monthly_fee_ngn ?? MONTHLY_FEE_NGN,
        status: 'pending',
        provider: 'flutterwave',
        payer_name: account.institution_name,
        payer_contact: account.email,
        institution_account_id: account.id,
      });
      return json({ reference });
    }

    return json({ error: 'Unknown action' }, 400);
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'Unexpected error' }, 500);
  }
});
