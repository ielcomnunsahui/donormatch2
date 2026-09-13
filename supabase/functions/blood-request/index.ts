import { corsHeaders } from 'npm:@supabase/supabase-js@2/cors';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { z } from 'npm:zod@3.23.8';

const REQUEST_FEE_NGN = 5000;

const bloodTypes = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'] as const;

const canReceiveFrom: Record<string, string[]> = {
  'A+': ['A+', 'A-', 'O+', 'O-'],
  'A-': ['A-', 'O-'],
  'B+': ['B+', 'B-', 'O+', 'O-'],
  'B-': ['B-', 'O-'],
  'AB+': ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'],
  'AB-': ['A-', 'B-', 'AB-', 'O-'],
  'O+': ['O+', 'O-'],
  'O-': ['O-'],
};

const CreateSchema = z.object({
  action: z.literal('create'),
  requester_type: z.enum(['individual', 'hospital']),
  hospital_name: z.string().trim().min(2).max(160),
  patient_name: z.string().trim().max(120).optional().nullable(),
  contact_person: z.string().trim().min(2).max(80),
  phone: z.string().trim().min(7).max(20),
  state: z.string().trim().min(2).max(80),
  lga: z.string().trim().min(2).max(80),
  blood_type: z.enum(bloodTypes),
  units: z.coerce.number().int().min(1).max(100),
  urgency: z.enum(['critical', 'urgent', 'standard']),
  institution_email: z.string().trim().email().max(160).optional().nullable(),
  access_code: z.string().trim().max(16).optional().nullable(),
});

const ConfirmSchema = z.object({
  action: z.literal('confirm-payment'),
  request_id: z.string().uuid(),
  reference: z.string().trim().min(6).max(60),
});

type Client = ReturnType<typeof createClient>;

function admin() {
  return createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });
}

async function matchDonors(supabase: Client, bloodType: string, state: string | null) {
  const compatible = canReceiveFrom[bloodType] ?? [bloodType];
  const query = supabase
    .from('donor_registrations')
    .select('id', { count: 'exact', head: true })
    .in('blood_type', compatible);
  if (state) query.ilike('city', `%${state}%`);
  const { count } = await query;
  return { compatible, matched: count ?? 0 };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const body = await req.json().catch(() => null);
    if (!body || typeof body !== 'object') return json({ error: 'Invalid request body' }, 400);

    const supabase = admin();

    if (body.action === 'create') {
      const parsed = CreateSchema.safeParse(body);
      if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);
      const d = parsed.data;

      // Hospitals / institutions request under their subscription instead of paying per request.
      if (d.requester_type === 'hospital') {
        if (!d.institution_email || !d.access_code) {
          return json({ error: 'Institution email and access code are required.' }, 400);
        }
        const { data: account } = await supabase
          .from('institution_accounts')
          .select('id, institution_name, status, trial_ends_at, next_billing_at')
          .ilike('email', d.institution_email)
          .eq('access_code', d.access_code.toUpperCase())
          .maybeSingle();
        if (!account) {
          return json({ error: 'No institution found for that email and access code.' }, 404);
        }
        if (!['trial', 'active'].includes(String(account.status))) {
          return json({ error: 'Your institution subscription is not active. Please renew to continue.' }, 402);
        }
        const { data: request, error } = await supabase
          .from('blood_requests')
          .insert({
            requester_type: 'hospital',
            hospital_name: d.hospital_name,
            patient_name: d.patient_name || null,
            contact_person: d.contact_person,
            phone: d.phone,
            state: d.state,
            lga: d.lga,
            location: `${d.lga}, ${d.state}`,
            blood_type: d.blood_type,
            units: d.units,
            urgency: d.urgency,
            status: 'matching',
            payment_status: 'subscription',
            payment_amount_ngn: 0,
          })
          .select('id')
          .single();
        if (error) return json({ error: error.message }, 400);

        const { compatible, matched } = await matchDonors(supabase, d.blood_type, d.state);
        return json({
          request_id: request.id,
          payment_required: false,
          institution_name: account.institution_name,
          matched_donors: matched,
          compatible_types: compatible,
        });
      }

      const reference = `DM-${Date.now().toString(36).toUpperCase()}-${crypto.randomUUID().slice(0, 6).toUpperCase()}`;
      const { data: request, error } = await supabase
        .from('blood_requests')
        .insert({
          requester_type: 'individual',
          hospital_name: d.hospital_name,
          patient_name: d.patient_name || null,
          contact_person: d.contact_person,
          phone: d.phone,
          state: d.state,
          lga: d.lga,
          location: `${d.lga}, ${d.state}`,
          blood_type: d.blood_type,
          units: d.units,
          urgency: d.urgency,
          status: 'awaiting_payment',
          payment_status: 'unpaid',
          payment_reference: reference,
          payment_amount_ngn: REQUEST_FEE_NGN,
        })
        .select('id')
        .single();
      if (error) return json({ error: error.message }, 400);

      const { error: payError } = await supabase.from('payments').insert({
        purpose: 'blood_request',
        reference,
        amount_ngn: REQUEST_FEE_NGN,
        status: 'pending',
        payer_name: d.contact_person,
        payer_contact: d.phone,
        blood_request_id: request.id,
      });
      if (payError) return json({ error: payError.message }, 400);

      return json({
        request_id: request.id,
        payment_required: true,
        reference,
        amount_ngn: REQUEST_FEE_NGN,
      });
    }

    if (body.action === 'confirm-payment') {
      const parsed = ConfirmSchema.safeParse(body);
      if (!parsed.success) return json({ error: parsed.error.flatten().fieldErrors }, 400);
      const { request_id, reference } = parsed.data;

      const { data: request, error: findError } = await supabase
        .from('blood_requests')
        .select('id, blood_type, state, payment_reference')
        .eq('id', request_id)
        .maybeSingle();
      if (findError) return json({ error: findError.message }, 400);
      if (!request || request.payment_reference !== reference) {
        return json({ error: 'Request not found for that payment reference' }, 404);
      }

      const nowIso = new Date().toISOString();
      await supabase.from('payments').update({ status: 'succeeded', paid_at: nowIso }).eq('reference', reference);
      await supabase
        .from('blood_requests')
        .update({ payment_status: 'paid', status: 'matching' })
        .eq('id', request_id);

      const { compatible, matched } = await matchDonors(
        supabase,
        String(request.blood_type),
        request.state ? String(request.state) : null,
      );

      return json({ ok: true, reference, matched_donors: matched, compatible_types: compatible });
    }

    return json({ error: 'Unknown action' }, 400);
  } catch (e) {
    return json({ error: e instanceof Error ? e.message : 'Unexpected error' }, 500);
  }
});
